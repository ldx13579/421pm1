require('dotenv').config();
const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const path = require('path');
const http = require('http');

const { initDatabase } = require('./database/db');

const authRoutes = require('./routes/auth');
const eldersRoutes = require('./routes/elders');
const appointmentsRoutes = require('./routes/appointments');
const serviceRecordsRoutes = require('./routes/service-records');
const vitalSignsRoutes = require('./routes/vital-signs');
const medicationRoutes = require('./routes/medication');
const healthSharingRoutes = require('./routes/health-sharing');
const devicesRoutes = require('./routes/devices');

const wsService = require('./services/websocket');
const scheduler = require('./services/scheduler');

const app = express();
const PORT = process.env.PORT || 3000;

const server = http.createServer(app);

app.use(cors());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

initDatabase();

wsService.init(server);
wsService.startHeartbeat();

scheduler.start();

app.use('/api/auth', authRoutes);
app.use('/api/elders', eldersRoutes);
app.use('/api/appointments', appointmentsRoutes);
app.use('/api/service-records', serviceRecordsRoutes);
app.use('/api/vital-signs', vitalSignsRoutes);
app.use('/api/medication', medicationRoutes);
app.use('/api/health-sharing', healthSharingRoutes);
app.use('/api/devices', devicesRoutes);

app.get('/api/health', (req, res) => {
  const wsStats = wsService.getStats();
  
  res.json({
    success: true,
    message: '社区养老系统API服务运行正常',
    timestamp: new Date().toISOString(),
    services: {
      websocket: {
        connectedClients: wsStats.connectedClients,
        onlineUsers: wsStats.onlineUsers
      },
      scheduler: scheduler.isRunning ? 'running' : 'stopped'
    }
  });
});

app.get('/api/ws/stats', (req, res) => {
  res.json({
    success: true,
    data: wsService.getStats()
  });
});

app.post('/api/scheduler/run/:task', async (req, res) => {
  try {
    const { task } = req.params;
    const result = await scheduler.runTaskManually(task);
    res.json(result);
  } catch (error) {
    console.error('手动执行定时任务错误:', error);
    res.status(500).json({
      success: false,
      message: '执行任务失败',
      error: error.message
    });
  }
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

const gracefulShutdown = () => {
  console.log('\n正在优雅关闭服务...');
  
  scheduler.stop();
  wsService.stopHeartbeat();
  
  server.close(() => {
    console.log('服务已关闭');
    process.exit(0);
  });
  
  setTimeout(() => {
    console.error('强制关闭');
    process.exit(1);
  }, 5000);
};

process.on('SIGTERM', gracefulShutdown);
process.on('SIGINT', gracefulShutdown);

server.listen(PORT, () => {
  console.log(`社区养老系统后端服务已启动`);
  console.log(`服务地址: http://localhost:${PORT}`);
  console.log(`API文档: http://localhost:${PORT}/api/health`);
  console.log(`WebSocket: ws://localhost:${PORT}/ws`);
});
