require('dotenv').config();
const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const path = require('path');

const { initDatabase } = require('./database/db');

const authRoutes = require('./routes/auth');
const eldersRoutes = require('./routes/elders');
const appointmentsRoutes = require('./routes/appointments');
const serviceRecordsRoutes = require('./routes/service-records');
const vitalSignsRoutes = require('./routes/vital-signs');
const medicationRoutes = require('./routes/medication');
const healthSharingRoutes = require('./routes/health-sharing');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

initDatabase();

app.use('/api/auth', authRoutes);
app.use('/api/elders', eldersRoutes);
app.use('/api/appointments', appointmentsRoutes);
app.use('/api/service-records', serviceRecordsRoutes);
app.use('/api/vital-signs', vitalSignsRoutes);
app.use('/api/medication', medicationRoutes);
app.use('/api/health-sharing', healthSharingRoutes);

app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    message: '社区养老系统API服务运行正常',
    timestamp: new Date().toISOString()
  });
});

app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

app.use((err, req, res, next) => {
  console.error('错误:', err);
  res.status(err.status || 500).json({
    success: false,
    message: err.message || '服务器内部错误',
    error: process.env.NODE_ENV === 'development' ? err.stack : undefined
  });
});

app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: '请求的资源不存在'
  });
});

app.listen(PORT, () => {
  console.log(`社区养老系统后端服务已启动`);
  console.log(`服务地址: http://localhost:${PORT}`);
  console.log(`API文档: http://localhost:${PORT}/api/health`);
});
