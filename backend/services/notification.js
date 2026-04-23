const { get, run, query } = require('../database/db');
const wsService = require('./websocket');

class NotificationService {
  constructor() {
    this.cooldowns = new Map();
    this.notificationLog = new Map();
    
    this.config = {
      missedMedication: {
        maxPerDay: 3,
        cooldownMinutes: 30,
        escalationIntervals: [0, 30, 60],
        maxEscalations: 3
      },
      medicationReminder: {
        maxPerDay: 10,
        cooldownMinutes: 5
      }
    };
  }

  canSendNotification(userId, type, key = null) {
    const now = Date.now();
    const config = this.config[type] || this.config.medicationReminder;
    
    const cooldownKey = `${userId}_${type}_${key || 'default'}`;
    const lastSent = this.cooldowns.get(cooldownKey);
    if (lastSent && (now - lastSent) < config.cooldownMinutes * 60 * 1000) {
      return { canSend: false, reason: 'cooldown', remaining: Math.ceil((config.cooldownMinutes * 60 * 1000 - (now - lastSent)) / 1000) };
    }
    
    const today = new Date().toISOString().split('T')[0];
    const logKey = `${userId}_${type}_${today}`;
    const todayCount = this.notificationLog.get(logKey) || 0;
    if (todayCount >= config.maxPerDay) {
      return { canSend: false, reason: 'daily_limit' };
    }
    
    return { canSend: true };
  }

  recordNotification(userId, type, key = null, data = {}) {
    const now = Date.now();
    const config = this.config[type] || this.config.medicationReminder;
    
    const cooldownKey = `${userId}_${type}_${key || 'default'}`;
    this.cooldowns.set(cooldownKey, now);
    
    const today = new Date().toISOString().split('T')[0];
    const logKey = `${userId}_${type}_${today}`;
    const currentCount = this.notificationLog.get(logKey) || 0;
    this.notificationLog.set(logKey, currentCount + 1);
    
    setTimeout(() => {
      this.cooldowns.delete(cooldownKey);
    }, config.cooldownMinutes * 60 * 1000 + 1000);
  }

  async sendMissedMedicationAlert(recordId) {
    const record = await get(`
      SELECT mr.*, 
             r.medication_name, r.dosage,
             e.name as elder_name, e.family_id
      FROM medication_records mr
      LEFT JOIN medication_reminders r ON mr.reminder_id = r.id
      LEFT JOIN elders e ON mr.elder_id = e.id
      WHERE mr.id = ?
    `, [parseInt(recordId)]);
    
    if (!record) {
      return { success: false, message: '记录不存在' };
    }
    
    const familyId = record.family_id;
    if (!familyId) {
      return { success: false, message: '无关联家属' };
    }
    
    const notificationKey = `${record.reminder_id}_${record.scheduled_date}_${record.scheduled_time}`;
    const checkResult = this.canSendNotification(familyId, 'missedMedication', notificationKey);
    
    if (!checkResult.canSend) {
      console.log(`[Notification] 漏服通知被限制: ${JSON.stringify(checkResult)}`);
      return { success: false, ...checkResult };
    }
    
    const notificationCount = await this.getTodayNotificationCount(familyId, 'missedMedication');
    let priority = 'normal';
    let escalationLevel = notificationCount;
    
    if (escalationLevel >= 2) {
      priority = 'high';
    }
    
    const wsResult = wsService.sendMissedMedicationAlert(familyId, record, record.elder_name);
    
    await run(`
      UPDATE medication_records 
      SET family_notified = 1, 
          notified_at = CURRENT_TIMESTAMP,
          notification_attempts = COALESCE(notification_attempts, 0) + 1
      WHERE id = ?
    `, [parseInt(recordId)]);
    
    await this.logNotification({
      user_id: familyId,
      type: 'missed_medication',
      related_type: 'medication_record',
      related_id: recordId,
      priority,
      escalation_level: escalationLevel,
      message: `${record.elder_name} 漏服了 ${record.medication_name}`,
      sent_successfully: wsResult.success ? 1 : 0,
      channel: 'websocket'
    });
    
    this.recordNotification(familyId, 'missedMedication', notificationKey);
    
    console.log(`[Notification] 漏服通知已发送: 家属ID=${familyId}, 老人=${record.elder_name}, 药品=${record.medication_name}`);
    
    return { 
      success: true, 
      wsResult,
      priority,
      escalationLevel
    };
  }

  async sendMedicationReminder(reminder, time, familyId, elderName) {
    const notificationKey = `${reminder.id}_${new Date().toISOString().split('T')[0]}_${time}`;
    const checkResult = this.canSendNotification(familyId, 'medicationReminder', notificationKey);
    
    if (!checkResult.canSend) {
      return { success: false, ...checkResult };
    }
    
    const reminderData = {
      ...reminder,
      scheduled_time: time,
      elder_name: elderName
    };
    
    const wsResult = wsService.sendMedicationReminder(familyId, reminderData);
    
    this.recordNotification(familyId, 'medicationReminder', notificationKey);
    
    console.log(`[Notification] 用药提醒已发送: 家属ID=${familyId}, 时间=${time}, 药品=${reminder.medication_name}`);
    
    return { success: true, wsResult };
  }

  async getTodayNotificationCount(userId, type) {
    const today = new Date().toISOString().split('T')[0];
    
    const typeMap = {
      'missedMedication': 'missed_medication',
      'medicationReminder': 'medication_reminder'
    };
    
    const dbType = typeMap[type] || type;
    
    const result = await get(`
      SELECT COUNT(*) as count 
      FROM notification_logs 
      WHERE user_id = ? AND type = ? AND DATE(created_at) = ?
    `, [parseInt(userId), dbType, today]);
    
    return result ? result.count : 0;
  }

  async logNotification(data) {
    const {
      user_id,
      type,
      related_type,
      related_id,
      priority = 'normal',
      escalation_level = 0,
      message,
      sent_successfully = 1,
      channel = 'websocket'
    } = data;
    
    return run(`
      INSERT INTO notification_logs (
        user_id, type, related_type, related_id,
        priority, escalation_level, message,
        sent_successfully, channel
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [
      parseInt(user_id),
      type,
      related_type || null,
      related_id ? parseInt(related_id) : null,
      priority,
      parseInt(escalation_level),
      message,
      sent_successfully,
      channel
    ]);
  }

  async getPendingNotifications() {
    return query(`
      SELECT nl.*, u.name as user_name
      FROM notification_logs nl
      LEFT JOIN users u ON nl.user_id = u.id
      WHERE nl.sent_successfully = 0
      ORDER BY nl.created_at DESC
      LIMIT 100
    `);
  }
}

const notificationService = new NotificationService();
module.exports = notificationService;
