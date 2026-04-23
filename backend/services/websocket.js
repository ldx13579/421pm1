const WebSocket = require('ws');
const http = require('http');
const url = require('url');
const querystring = require('querystring');

class WebSocketService {
  constructor() {
    this.wss = null;
    this.clients = new Map();
    this.userToClients = new Map();
  }

  init(server) {
    this.wss = new WebSocket.Server({ noServer: true });
    
    server.on('upgrade', (req, socket, head) => {
      const parsedUrl = url.parse(req.url);
      
      if (parsedUrl.pathname === '/ws') {
        this.wss.handleUpgrade(req, socket, head, (ws) => {
          this.handleConnection(ws, req);
        });
      }
    });
    
    this.wss.on('connection', (ws, req) => {
      this.handleConnection(ws, req);
    });
    
    console.log('[WebSocket] 服务初始化完成');
  }

  handleConnection(ws, req) {
    const clientId = this.generateClientId();
    const parsedUrl = url.parse(req.url);
    const query = querystring.parse(parsedUrl.query || '');
    
    const userId = query.userId ? parseInt(query.userId) : null;
    const userRole = query.role || null;
    
    ws.clientId = clientId;
    ws.userId = userId;
    ws.userRole = userRole;
    ws.isAlive = true;
    
    this.clients.set(clientId, ws);
    
    if (userId) {
      if (!this.userToClients.has(userId)) {
        this.userToClients.set(userId, new Set());
      }
      this.userToClients.get(userId).add(clientId);
    }
    
    console.log(`[WebSocket] 客户端连接: ${clientId}, 用户: ${userId || '未知'}, 角色: ${userRole || '未知'}`);
    
    ws.on('pong', () => {
      ws.isAlive = true;
    });
    
    ws.on('message', (data) => {
      try {
        const message = JSON.parse(data.toString());
        this.handleMessage(ws, message);
      } catch (err) {
        console.error('[WebSocket] 消息解析错误:', err.message);
      }
    });
    
    ws.on('close', () => {
      this.handleDisconnect(clientId, userId);
    });
    
    ws.on('error', (err) => {
      console.error(`[WebSocket] 客户端错误 ${clientId}:`, err.message);
      this.handleDisconnect(clientId, userId);
    });
    
    this.sendToClient(ws, {
      type: 'connected',
      clientId,
      message: 'WebSocket连接已建立'
    });
  }

  handleDisconnect(clientId, userId) {
    this.clients.delete(clientId);
    
    if (userId && this.userToClients.has(userId)) {
      this.userToClients.get(userId).delete(clientId);
      if (this.userToClients.get(userId).size === 0) {
        this.userToClients.delete(userId);
      }
    }
    
    console.log(`[WebSocket] 客户端断开: ${clientId}`);
  }

  handleMessage(ws, message) {
    const { type, data } = message;
    
    switch (type) {
      case 'ping':
        this.sendToClient(ws, { type: 'pong', timestamp: Date.now() });
        break;
      case 'subscribe':
        console.log(`[WebSocket] 客户端订阅: ${JSON.stringify(data)}`);
        break;
      case 'unsubscribe':
        console.log(`[WebSocket] 客户端取消订阅: ${JSON.stringify(data)}`);
        break;
      default:
        console.log(`[WebSocket] 收到未知消息类型: ${type}`);
    }
  }

  sendToClient(ws, message) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(message));
    }
  }

  sendToUser(userId, message) {
    const clientIds = this.userToClients.get(userId);
    if (!clientIds) {
      return { success: false, message: '用户不在线' };
    }
    
    let sentCount = 0;
    clientIds.forEach(clientId => {
      const ws = this.clients.get(clientId);
      if (ws && ws.readyState === WebSocket.OPEN) {
        this.sendToClient(ws, message);
        sentCount++;
      }
    });
    
    return { success: true, sentCount };
  }

  broadcastToRole(role, message) {
    let sentCount = 0;
    
    this.clients.forEach((ws) => {
      if (ws.userRole === role && ws.readyState === WebSocket.OPEN) {
        this.sendToClient(ws, message);
        sentCount++;
      }
    });
    
    return { success: true, sentCount };
  }

  broadcast(message) {
    let sentCount = 0;
    
    this.clients.forEach((ws) => {
      if (ws.readyState === WebSocket.OPEN) {
        this.sendToClient(ws, message);
        sentCount++;
      }
    });
    
    return { success: true, sentCount };
  }

  sendMedicationReminder(userId, reminder) {
    return this.sendToUser(userId, {
      type: 'medication_reminder',
      data: {
        ...reminder,
        notificationType: 'reminder',
        title: '用药提醒',
        body: `请按时服用: ${reminder.medication_name} ${reminder.dosage || ''}`
      },
      timestamp: Date.now()
    });
  }

  sendMissedMedicationAlert(userId, record, elderName) {
    return this.sendToUser(userId, {
      type: 'missed_medication_alert',
      data: {
        ...record,
        elderName,
        notificationType: 'alert',
        title: '漏服提醒',
        body: `${elderName} 漏服了 ${record.medication_name || '药品'}`,
        urgency: 'high'
      },
      timestamp: Date.now()
    });
  }

  sendVitalSignsAlert(userId, alert) {
    return this.sendToUser(userId, {
      type: 'vital_signs_alert',
      data: {
        ...alert,
        notificationType: 'alert',
        title: alert.type === 'high' ? '指标偏高警告' : '指标偏低警告',
        body: alert.message
      },
      timestamp: Date.now()
    });
  }

  generateClientId() {
    return `client_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  startHeartbeat() {
    this.heartbeatInterval = setInterval(() => {
      this.clients.forEach((ws, clientId) => {
        if (!ws.isAlive) {
          console.log(`[WebSocket] 心跳超时，断开连接: ${clientId}`);
          ws.terminate();
          return;
        }
        
        ws.isAlive = false;
        if (ws.readyState === WebSocket.OPEN) {
          ws.ping();
        }
      });
    }, 30000);
    
    console.log('[WebSocket] 心跳检测已启动 (30秒)');
  }

  stopHeartbeat() {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
      this.heartbeatInterval = null;
    }
  }

  getStats() {
    return {
      connectedClients: this.clients.size,
      onlineUsers: this.userToClients.size
    };
  }
}

const wsService = new WebSocketService();
module.exports = wsService;
