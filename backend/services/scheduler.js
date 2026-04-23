const cron = require('node-cron');
const { get, run, query } = require('../database/db');
const notificationService = require('./notification');
const deviceManager = require('../devices/manager');

class SchedulerService {
  constructor() {
    this.jobs = [];
    this.isRunning = false;
  }

  start() {
    if (this.isRunning) {
      console.log('[Scheduler] 定时任务已在运行');
      return;
    }
    
    this.isRunning = true;
    
    const checkMedicationReminders = cron.schedule('* * * * *', async () => {
      try {
        await this.checkMedicationTime();
      } catch (err) {
        console.error('[Scheduler] 检查用药时间出错:', err.message);
      }
    });
    this.jobs.push(checkMedicationReminders);
    console.log('[Scheduler] 用药时间检查任务已启动 (每分钟执行)');
    
    const checkMissedMedication = cron.schedule('*/5 * * * *', async () => {
      try {
        await this.checkMissedMedication();
      } catch (err) {
        console.error('[Scheduler] 检查漏服出错:', err.message);
      }
    });
    this.jobs.push(checkMissedMedication);
    console.log('[Scheduler] 漏服检查任务已启动 (每5分钟执行)');
    
    const syncDevices = cron.schedule('0 */4 * * *', async () => {
      try {
        await this.autoSyncAllDevices();
      } catch (err) {
        console.error('[Scheduler] 设备同步出错:', err.message);
      }
    });
    this.jobs.push(syncDevices);
    console.log('[Scheduler] 设备同步任务已启动 (每4小时执行)');
    
    console.log('[Scheduler] 所有定时任务已启动');
  }

  stop() {
    this.jobs.forEach(job => job.stop());
    this.jobs = [];
    this.isRunning = false;
    console.log('[Scheduler] 所有定时任务已停止');
  }

  async checkMedicationTime() {
    const now = new Date();
    const today = now.toISOString().split('T')[0];
    const currentTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    
    const activeReminders = await query(`
      SELECT mr.*, e.name as elder_name, e.family_id
      FROM medication_reminders mr
      LEFT JOIN elders e ON mr.elder_id = e.id
      WHERE mr.is_active = 1
        AND (mr.duration_start <= ? OR mr.duration_start IS NULL)
        AND (mr.duration_end >= ? OR mr.duration_end IS NULL)
    `, [today, today]);
    
    for (const reminder of activeReminders) {
      const times = reminder.administration_time ? JSON.parse(reminder.administration_time) : [];
      
      for (const time of times) {
        if (time === currentTime) {
          const existingRecord = await get(`
            SELECT * FROM medication_records 
            WHERE reminder_id = ? 
              AND scheduled_date = ? 
              AND scheduled_time = ?
          `, [reminder.id, today, time]);
          
          if (!existingRecord) {
            console.log(`[Scheduler] 用药时间到达: ${reminder.elder_name} - ${reminder.medication_name} - ${time}`);
            
            if (reminder.family_id) {
              await notificationService.sendMedicationReminder(
                reminder, 
                time, 
                reminder.family_id,
                reminder.elder_name
              );
            }
          }
        }
      }
    }
  }

  async checkMissedMedication() {
    const now = new Date();
    const today = now.toISOString().split('T')[0];
    const currentTime = now.getHours() * 60 + now.getMinutes();
    
    const activeReminders = await query(`
      SELECT mr.*, e.name as elder_name, e.family_id, e.id as elder_id
      FROM medication_reminders mr
      LEFT JOIN elders e ON mr.elder_id = e.id
      WHERE mr.is_active = 1
        AND (mr.duration_start <= ? OR mr.duration_start IS NULL)
        AND (mr.duration_end >= ? OR mr.duration_end IS NULL)
    `, [today, today]);
    
    for (const reminder of activeReminders) {
      const times = reminder.administration_time ? JSON.parse(reminder.administration_time) : [];
      
      for (const time of times) {
        const [hours, minutes] = time.split(':').map(Number);
        const scheduledMinutes = hours * 60 + minutes;
        const gracePeriod = 30;
        
        if (currentTime > scheduledMinutes + gracePeriod) {
          let existingRecord = await get(`
            SELECT * FROM medication_records 
            WHERE reminder_id = ? 
              AND scheduled_date = ? 
              AND scheduled_time = ?
          `, [reminder.id, today, time]);
          
          if (!existingRecord) {
            const insertResult = await run(`
              INSERT INTO medication_records (
                reminder_id, elder_id, scheduled_date, scheduled_time,
                status, family_notified
              ) VALUES (?, ?, ?, ?, 'missed', 0)
            `, [
              parseInt(reminder.id),
              parseInt(reminder.elder_id),
              today,
              time
            ]);
            
            console.log(`[Scheduler] 自动标记漏服: ${reminder.elder_name} - ${reminder.medication_name} - ${time}`);
            
            existingRecord = {
              id: insertResult.lastID,
              reminder_id: reminder.id,
              elder_id: reminder.elder_id,
              scheduled_date: today,
              scheduled_time: time,
              status: 'missed'
            };
          }
          
          if (existingRecord.status === 'missed' && existingRecord.family_notified === 0) {
            console.log(`[Scheduler] 准备发送漏服通知: ${reminder.elder_name} - ${reminder.medication_name}`);
            
            await notificationService.sendMissedMedicationAlert(existingRecord.id);
          }
        }
      }
    }
  }

  async autoSyncAllDevices() {
    console.log('[Scheduler] 开始自动同步所有设备数据...');
    
    const devices = await query(`
      SELECT d.*, e.name as elder_name
      FROM devices d
      LEFT JOIN elders e ON d.elder_id = e.id
      WHERE d.is_active = 1
    `);
    
    let syncedCount = 0;
    
    for (const device of devices) {
      try {
        const syncResult = await this.syncSingleDevice(device);
        if (syncResult.success) {
          syncedCount++;
        }
      } catch (err) {
        console.error(`[Scheduler] 同步设备失败 ${device.id}:`, err.message);
      }
    }
    
    console.log(`[Scheduler] 设备同步完成: 成功 ${syncedCount}/${devices.length}`);
  }

  async syncSingleDevice(device) {
    const readResult = await deviceManager.readDeviceData(device.id);
    
    if (!readResult.success) {
      return readResult;
    }
    
    const data = readResult.data;
    const today = new Date().toISOString().split('T')[0];
    const currentTime = new Date().toTimeString().slice(0, 5);
    
    if (data.device_type === 'blood_pressure_monitor') {
      await run(`
        INSERT INTO vital_signs (
          elder_id, measurement_date, measurement_time,
          systolic_pressure, diastolic_pressure, pulse_pressure, heart_rate,
          device_type, device_serial, notes
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `, [
        parseInt(device.elder_id),
        today,
        currentTime,
        data.systolic_pressure,
        data.diastolic_pressure,
        data.pulse_pressure,
        data.heart_rate,
        data.device_type,
        data.device_serial,
        `自动同步自设备: ${device.brand} ${device.model || ''}`
      ]);
      
      console.log(`[Scheduler] 血压数据已保存: ${data.systolic_pressure}/${data.diastolic_pressure} mmHg`);
    }
    else if (data.device_type === 'blood_glucose_meter') {
      await run(`
        INSERT INTO vital_signs (
          elder_id, measurement_date, measurement_time,
          blood_glucose, glucose_measurement_type,
          device_type, device_serial, notes
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `, [
        parseInt(device.elder_id),
        today,
        currentTime,
        data.blood_glucose,
        data.glucose_measurement_type,
        data.device_type,
        data.device_serial,
        `自动同步自设备: ${device.brand} ${device.model || ''}`
      ]);
      
      console.log(`[Scheduler] 血糖数据已保存: ${data.blood_glucose} mmol/L`);
    }
    
    await run(`
      UPDATE devices 
      SET last_synced_at = CURRENT_TIMESTAMP,
          sync_count = COALESCE(sync_count, 0) + 1
      WHERE id = ?
    `, [parseInt(device.id)]);
    
    return { success: true };
  }

  async runTaskManually(taskName) {
    switch (taskName) {
      case 'checkMedication':
        await this.checkMedicationTime();
        return { success: true, message: '用药时间检查已执行' };
      case 'checkMissed':
        await this.checkMissedMedication();
        return { success: true, message: '漏服检查已执行' };
      case 'syncDevices':
        await this.autoSyncAllDevices();
        return { success: true, message: '设备同步已执行' };
      default:
        return { success: false, message: '未知任务' };
    }
  }
}

const scheduler = new SchedulerService();
module.exports = scheduler;
