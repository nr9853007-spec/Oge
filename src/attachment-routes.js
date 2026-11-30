const express = require('express');
const crypto = require('node:crypto');
const multer = require('multer');

const allowedTypes = new Set([
  'image/jpeg','image/png','image/webp','application/pdf','text/plain',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
]);
const upload = multer({
  storage:multer.memoryStorage(),
  limits:{fileSize:10*1024*1024,files:1},
  fileFilter:(_req,file,done) => {
    if (allowedTypes.has(file.mimetype)) done(null,true);
    else done(new Error('Этот тип файла пока не поддерживается.'));
  }
});

function createAttachmentRouter(supabase,requireTelegram) {
  const router = express.Router();
  router.post('/tasks/:id/attachments',requireTelegram,upload.single('file'),async(req,res,next) => {
    try {
      if (!req.file) return res.status(400).json({error:'Выбери файл.'});
      const {data:task,error:taskError} = await supabase.from('tasks').select('id')
        .eq('id',req.params.id).eq('telegram_user_id',req.telegramUser.id).maybeSingle();
      if (taskError) throw taskError;
      if (!task) return res.status(404).json({error:'Задание не найдено.'});
      const safeName = req.file.originalname.replace(/[^\\p{L}\\p{N}._-]/gu,'_').slice(0,120);
      const storagePath = req.telegramUser.id + '/' + task.id + '/' + crypto.randomUUID() + '-' + safeName;
      const {error:storageError} = await supabase.storage.from('task-files')
        .upload(storagePath,req.file.buffer,{contentType:req.file.mimetype,upsert:false});
      if (storageError) throw storageError;
      const {data,error} = await supabase.from('task_attachments').insert({
        task_id:task.id,telegram_user_id:req.telegramUser.id,file_name:req.file.originalname.slice(0,180),
        storage_path:storagePath,mime_type:req.file.mimetype,size_bytes:req.file.size
      }).select('*').single();
      if (error) {
        await supabase.storage.from('task-files').remove([storagePath]);
        throw error;
      }
      res.status(201).json({attachment:data});
    } catch(error) { next(error); }
  });
  router.get('/attachments/:id/url',requireTelegram,async(req,res,next) => {
    try {
      const {data:item,error} = await supabase.from('task_attachments').select('*')
        .eq('id',req.params.id).eq('telegram_user_id',req.telegramUser.id).maybeSingle();
      if (error) throw error;
      if (!item) return res.status(404).json({error:'Файл не найден.'});
      const {data,error:urlError} = await supabase.storage.from('task-files').createSignedUrl(item.storage_path,60);
      if (urlError) throw urlError;
      res.json({url:data.signedUrl});
    } catch(error) { next(error); }
  });
  return router;
}
module.exports = {createAttachmentRouter};
