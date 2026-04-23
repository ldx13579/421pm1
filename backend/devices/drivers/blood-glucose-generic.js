const DeviceInterface = require('../interface');

class GenericBloodGlucoseDriver extends DeviceInterface {
  constructor(config) {
    super(config);
    this.deviceType = 'blood_glucose_meter';
  }

  static getSupportedTypes() {
    return ['blood_glucose_meter'];
  }

  static getBrand() {
    return 'generic';
  }

  async connect() {
    console.log(`[BG Driver] 尝试连接设备: ${this.config.deviceId || '未知设备'}`);
    this.connected = true;
    return { success: true, message: '设备已连接' };
  }

  async disconnect() {
    this.connected = false;
    return { success: true, message: '设备已断开' };
  }

  async readData() {
    if (!this.connected) {
      throw new Error('设备未连接');
    }
    
    const bloodGlucose = parseFloat((Math.random() * 8 + 3.5).toFixed(1));
    const types = ['fasting', 'postprandial', 'random'];
    const measurementType = types[Math.floor(Math.random() * types.length)];
    
    return {
      device_type: 'blood_glucose_meter',
      blood_glucose: bloodGlucose,
      glucose_measurement_type: measurementType,
      measurement_time: new Date().toISOString(),
      device_serial: this.config.deviceSerial || 'UNKNOWN',
      brand: this.constructor.getBrand()
    };
  }

  async getDeviceInfo() {
    return {
      type: this.deviceType,
      brand: this.constructor.getBrand(),
      model: this.config.model || 'Generic BG Meter',
      serial: this.config.deviceSerial || 'UNKNOWN',
      connected: this.connected
    };
  }
}

module.exports = GenericBloodGlucoseDriver;
