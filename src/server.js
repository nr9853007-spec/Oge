require('dotenv').config();
const path = require('node:path');
const express = require('express');
const helmet = require('helmet');
const { createClient } = require('@supabase/supabase-js');
const { verifyTelegramInitData } = require('./telegram-auth');
const { createAttachmentRouter } = require('./attachment-routes');

const required = ['TELEGRAM_BOT_TOKEN','SUPABASE_URL','SUPABASE_SERVICE_ROLE_KEY'];
const missing = required.filter((key) => !process.env[key]);
if (missing.length) {
  console.error('Missing environment variables: ' + missing.join(', '));
  process.exit(1);
}
const supabase = createClient(process.env.SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{
  auth:{persistSession:false,autoRefreshToken:false}
});
const app = express();
app.disable('x-powered-by');
app.set('trust proxy',1);
app.use(helmet({contentSecurityPolicy:false}));
app.use(express.json({limit:'100kb'}));
app.use(express.static(path.join(__dirname,'..','public')));

function requireTelegram(req,res,next) {
  const user = verifyTelegramInitData(req.get('x-telegram-init-data'),process.env.TELEGRAM_BOT_TOKEN);
  if (!user) return res.status(401).json({error:'Не удалось подтвердить вход через Telegram. Открой приложение заново.'});
  req.telegramUser = user;
  next();
}
function cleanTask(body,partial) {
  const out = {};
  if (!partial || body.title !== undefined) {
    const title = String(body.title || '').trim();
    if (!title || title.length > 180) throw new Error('Название обязательно и должно быть не длиннее 180 символов.');
    out.title = title;
  }
  ['description','notes'].forEach((key) => {
    if (body[key] !== undefined) out[key] = String(body[key]).slice(0,key === 'notes' ? 10000 : 5000);
  });
  if (body.due_date !== undefined) {
    if (body.due_date && !/^\d{4}-\d{2}-\d{2}$/.test(body.due_date)) throw new Error('Некорректная дата срока.');
    out.due_date = body.due_date || null;
  }
  if (body.priority !== undefined) {
    if (!['low','medium','high'].includes(body.priority)) throw new Error('Некорректный приоритет.');
    out.priority = body.priority;
  }
  if (body.status !== undefined) {
    if (!['new','in_progress','done'].includes(body.status)) throw new Error('Некорректный статус.');
    out.status = body.status;
  }
  return out;
}
app.use('/api',createAttachmentRouter(supabase,requireTelegram));
app.get('/api/health',(_req,res) => res.json({ok:true,app:'oge'}));
app.get('/api/auth/me',requireTelegram,(req,res) => res.json({user:req.telegramUser}));

app.get('/api/tasks',requireTelegram,async(req,res,next) => {
  try {
    let query = supabase.from('tasks').select('*,task_links(*),task_attachments(*)')
      .eq('telegram_user_id',req.telegramUser.id)
      .order('due_date',{ascending:true,nullsFirst:false})
      .order('created_at',{ascending:false});
    if (req.query.status && ['new','in_progress','done'].includes(req.query.status)) query = query.eq('status',req.query.status);
    const {data,error} = await query;
    if (error) throw error;
    res.json({tasks:data || []});
  } catch(error) { next(error); }
});
app.post('/api/tasks',requireTelegram,async(req,res,next) => {
  try {
    const values = cleanTask(req.body,false);
    const {data:task,error} = await supabase.from('tasks')
      .insert({...values,telegram_user_id:req.telegramUser.id}).select('*').single();
    if (error) throw error;
    const links = Array.isArray(req.body.links) ? req.body.links.slice(0,10) : [];
    const rows = links.map((item) => ({
      task_id:task.id,title:String(item.title || '').slice(0,120),url:String(item.url || '').trim()
    })).filter((item) => /^https?:\/\//i.test(item.url) && item.url.length <= 2048);
    if (rows.length) {
      const result = await supabase.from('task_links').insert(rows);
      if (result.error) throw result.error;
    }
    res.status(201).json({task});
  } catch(error) { next(error); }
});
app.patch('/api/tasks/:id',requireTelegram,async(req,res,next) => {
  try {
    const values = cleanTask(req.body,true);
    const hasLinks = Array.isArray(req.body.links);
    if (!Object.keys(values).length && !hasLinks) return res.status(400).json({error:'Нет изменений.'});
    values.updated_at = new Date().toISOString();
    let data = null;
    if (Object.keys(values).length) {
      const result = await supabase.from('tasks').update(values)
        .eq('id',req.params.id).eq('telegram_user_id',req.telegramUser.id).select('*').maybeSingle();
      if (result.error) throw result.error;
      data = result.data;
    } else {
      const result = await supabase.from('tasks').select('*')
        .eq('id',req.params.id).eq('telegram_user_id',req.telegramUser.id).maybeSingle();
      if (result.error) throw result.error;
      data = result.data;
    }
    if (!data) return res.status(404).json({error:'Задание не найдено.'});
    if (hasLinks) {
      const removed = await supabase.from('task_links').delete().eq('task_id',data.id);
      if (removed.error) throw removed.error;
      const rows = req.body.links.slice(0,10).map((item) => ({
        task_id:data.id,title:String(item.title || '').slice(0,120),url:String(item.url || '').trim()
      })).filter((item) => /^https?:\/\//i.test(item.url) && item.url.length <= 2048);
      if (rows.length) {
        const inserted = await supabase.from('task_links').insert(rows);
        if (inserted.error) throw inserted.error;
      }
    }
    res.json({task:data});
  } catch(error) { next(error); }
});
app.delete('/api/tasks/:id',requireTelegram,async(req,res,next) => {
  try {
    const {data,error} = await supabase.from('tasks').delete()
      .eq('id',req.params.id).eq('telegram_user_id',req.telegramUser.id).select('id').maybeSingle();
    if (error) throw error;
    if (!data) return res.status(404).json({error:'Задание не найдено.'});
    res.json({ok:true});
  } catch(error) { next(error); }
});

app.use((error,_req,res,_next) => {
  console.error(error);
  res.status(500).json({error:'Внутренняя ошибка сервера.'});
});
const port = Number(process.env.PORT || 3000);
app.listen(port,() => console.log('OGE Mini App listening on port ' + port));
