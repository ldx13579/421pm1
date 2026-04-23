-- 用户表（存储家属、护工、医护人员的登录信息）
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT UNIQUE NOT NULL,
  password TEXT NOT NULL,
  role TEXT NOT NULL, -- 'family' (家属), 'caregiver' (护工), 'medical' (医护)
  name TEXT NOT NULL,
  phone TEXT,
  email TEXT,
  avatar TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 家属信息表（存储家属的详细信息）
CREATE TABLE IF NOT EXISTS family_members (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER UNIQUE NOT NULL,
  relation TEXT, -- 与老人的关系
  address TEXT,
  emergency_contact TEXT,
  emergency_phone TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id)
);

-- 护工信息表（存储护工的详细信息）
CREATE TABLE IF NOT EXISTS caregivers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER UNIQUE NOT NULL,
  certification TEXT, -- 资质证书
  experience INTEGER, -- 工作经验（年）
  skills TEXT, -- 技能特长
  rating REAL DEFAULT 5.0, -- 评分
  status TEXT DEFAULT 'available', -- 'available' (可用), 'busy' (忙碌), 'offline' (离线)
  bio TEXT, -- 个人简介
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id)
);

-- 医护人员信息表（存储医护人员的详细信息）
CREATE TABLE IF NOT EXISTS medical_staff (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER UNIQUE NOT NULL,
  department TEXT, -- 科室
  title TEXT, -- 职称
  license_number TEXT, -- 执业证号
  specialty TEXT, -- 专长
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id)
);

-- 老人信息表
CREATE TABLE IF NOT EXISTS elders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  family_id INTEGER NOT NULL, -- 所属家属用户ID
  name TEXT NOT NULL,
  age INTEGER,
  gender TEXT, -- 'male', 'female'
  id_card TEXT UNIQUE,
  health_status TEXT, -- 健康状况
  medical_history TEXT, -- 既往病史
  dietary_restrictions TEXT, -- 饮食禁忌
  address TEXT,
  phone TEXT,
  emergency_contact TEXT,
  emergency_phone TEXT,
  photo TEXT,
  notes TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (family_id) REFERENCES users(id)
);

-- 预约订单表
CREATE TABLE IF NOT EXISTS appointments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  elder_id INTEGER NOT NULL,
  family_id INTEGER NOT NULL,
  caregiver_id INTEGER,
  service_type TEXT NOT NULL, -- 服务类型：'daily_care' (日常照料), 'medical_care' (医疗护理), 'companionship' (陪伴), 'housekeeping' (家政)
  service_date DATE NOT NULL,
  service_time TEXT NOT NULL,
  duration INTEGER, -- 服务时长（分钟）
  status TEXT DEFAULT 'pending', -- 'pending' (待确认), 'confirmed' (已确认), 'in_progress' (进行中), 'completed' (已完成), 'cancelled' (已取消)
  notes TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (elder_id) REFERENCES elders(id),
  FOREIGN KEY (family_id) REFERENCES users(id),
  FOREIGN KEY (caregiver_id) REFERENCES users(id)
);

-- 服务记录表
CREATE TABLE IF NOT EXISTS service_records (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  appointment_id INTEGER NOT NULL,
  caregiver_id INTEGER NOT NULL,
  elder_id INTEGER NOT NULL,
  service_date DATE NOT NULL,
  start_time TEXT,
  end_time TEXT,
  health_status TEXT, -- 老人健康状况
  service_details TEXT, -- 服务详情
  medication TEXT, -- 用药情况
  mood TEXT, -- 精神状态
  blood_pressure TEXT, -- 血压
  heart_rate INTEGER, -- 心率
  temperature REAL, -- 体温
  notes TEXT,
  photos TEXT, -- 服务照片（JSON数组）
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (appointment_id) REFERENCES appointments(id),
  FOREIGN KEY (caregiver_id) REFERENCES users(id),
  FOREIGN KEY (elder_id) REFERENCES elders(id)
);

-- 体征数据表（存储血压、血糖、心率、体温等健康数据）
CREATE TABLE IF NOT EXISTS vital_signs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  elder_id INTEGER NOT NULL,
  measurement_date DATE NOT NULL,
  measurement_time TEXT NOT NULL,
  systolic_pressure INTEGER, -- 收缩压（高压）
  diastolic_pressure INTEGER, -- 舒张压（低压）
  pulse_pressure INTEGER, -- 脉压差
  heart_rate INTEGER, -- 心率（次/分）
  blood_glucose REAL, -- 血糖值
  glucose_measurement_type TEXT, -- 血糖测量类型：'fasting' (空腹), 'postprandial' (餐后), 'random' (随机)
  temperature REAL, -- 体温（°C）
  weight REAL, -- 体重（kg）
  height REAL, -- 身高（cm）
  bmi REAL, -- BMI指数
  oxygen_saturation INTEGER, -- 血氧饱和度（%）
  respiratory_rate INTEGER, -- 呼吸频率（次/分）
  device_type TEXT, -- 设备类型：'blood_pressure_monitor', 'blood_glucose_meter', 'smartwatch', 'thermometer', 'scale', 'manual'
  device_serial TEXT, -- 设备序列号
  notes TEXT, -- 备注
  caregiver_id INTEGER, -- 测量人（护工ID，可选，用户自己测量则为空）
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (elder_id) REFERENCES elders(id),
  FOREIGN KEY (caregiver_id) REFERENCES users(id)
);

-- 用药提醒表
CREATE TABLE IF NOT EXISTS medication_reminders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  elder_id INTEGER NOT NULL,
  medication_name TEXT NOT NULL, -- 药品名称
  generic_name TEXT, -- 通用名
  dosage TEXT, -- 剂量（如：1片、10mg）
  frequency TEXT NOT NULL, -- 频率：'once_daily', 'twice_daily', 'three_times_daily', 'four_times_daily', 'before_bed', 'as_needed'
  administration_time TEXT, -- 用药时间（JSON数组，如：["08:00", "12:00", "20:00"]）
  administration_type TEXT, -- 用药方式：'before_meal', 'after_meal', 'before_bed', 'anytime', 'empty_stomach'
  duration_start DATE, -- 用药开始日期
  duration_end DATE, -- 用药结束日期（可选，长期用药则为空）
  quantity INTEGER, -- 剩余药量（片数）
  refill_threshold INTEGER, -- 补充提醒阈值（剩余少于此数量时提醒）
  physician_name TEXT, -- 开处方医生姓名
  indication TEXT, -- 适应症/用途
  side_effects TEXT, -- 副作用注意事项
  is_active INTEGER DEFAULT 1, -- 是否启用：0=禁用, 1=启用
  created_by INTEGER NOT NULL, -- 创建人ID（家属或护工）
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (elder_id) REFERENCES elders(id),
  FOREIGN KEY (created_by) REFERENCES users(id)
);

-- 服药记录表
CREATE TABLE IF NOT EXISTS medication_records (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  reminder_id INTEGER NOT NULL,
  elder_id INTEGER NOT NULL,
  scheduled_date DATE NOT NULL, -- 计划用药日期
  scheduled_time TEXT NOT NULL, -- 计划用药时间
  actual_time TEXT, -- 实际服药时间
  status TEXT NOT NULL, -- 'pending' (待确认), 'taken' (已服药), 'missed' (漏服), 'skipped' (跳过)
  confirmation_method TEXT, -- 确认方式：'scan' (扫码), 'button' (点击确认), 'caregiver_confirm' (护工确认), 'auto' (自动)
  notes TEXT, -- 备注
  family_notified INTEGER DEFAULT 0, -- 是否通知家属：0=未通知, 1=已通知
  notified_at DATETIME, -- 通知时间
  caregiver_id INTEGER, -- 确认人（护工ID，可选）
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (reminder_id) REFERENCES medication_reminders(id),
  FOREIGN KEY (elder_id) REFERENCES elders(id),
  FOREIGN KEY (caregiver_id) REFERENCES users(id)
);

-- 健康档案授权表（用于医院/医生跨机构调阅）
CREATE TABLE IF NOT EXISTS health_record_sharing (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  elder_id INTEGER NOT NULL,
  family_id INTEGER NOT NULL, -- 授权人家属ID
  share_type TEXT NOT NULL, -- 'hospital', 'doctor', 'institution'
  recipient_name TEXT NOT NULL, -- 接收方名称（医院名、医生名、机构名）
  recipient_id TEXT, -- 接收方标识（可选，用于系统对接）
  recipient_contact TEXT, -- 接收方联系方式
  share_purpose TEXT, -- 授权用途
  access_scope TEXT NOT NULL, -- 访问范围（JSON数组）：['vital_signs', 'medication', 'medical_history', 'service_records', 'all']
  start_date DATE NOT NULL, -- 授权开始日期
  end_date DATE, -- 授权结束日期（永久授权则为空）
  is_permanent INTEGER DEFAULT 0, -- 是否永久授权：0=临时, 1=永久
  is_active INTEGER DEFAULT 1, -- 是否有效：0=已撤销, 1=有效
  revoked_at DATETIME, -- 撤销时间
  revoked_by INTEGER, -- 撤销人ID
  share_code TEXT UNIQUE, -- 分享码（用于扫码或输入获取）
  qr_code_url TEXT, -- 二维码图片URL
  view_count INTEGER DEFAULT 0, -- 被访问次数
  last_accessed_at DATETIME, -- 最后访问时间
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (elder_id) REFERENCES elders(id),
  FOREIGN KEY (family_id) REFERENCES users(id)
);

-- 智能设备注册表（用于对接不同品牌的智能设备）
CREATE TABLE IF NOT EXISTS devices (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  elder_id INTEGER NOT NULL,
  brand TEXT NOT NULL, -- 设备品牌：'omron', 'yuwell', 'xiaomi', 'generic' 等
  device_type TEXT NOT NULL, -- 设备类型：'blood_pressure_monitor', 'blood_glucose_meter', 'smartwatch', 'thermometer', 'scale'
  device_serial TEXT UNIQUE NOT NULL, -- 设备序列号/唯一标识
  model TEXT, -- 设备型号
  config TEXT, -- 设备配置（JSON对象，存储驱动特定配置）
  is_active INTEGER DEFAULT 1, -- 是否启用：0=禁用, 1=启用
  is_connected INTEGER DEFAULT 0, -- 是否已连接：0=未连接, 1=已连接
  last_connected_at DATETIME, -- 最后连接时间
  last_synced_at DATETIME, -- 最后同步时间
  sync_count INTEGER DEFAULT 0, -- 同步次数
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (elder_id) REFERENCES elders(id)
);

-- 通知日志表（用于追踪通知发送，实现防轰炸策略）
CREATE TABLE IF NOT EXISTS notification_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL, -- 接收通知的用户ID（家属）
  type TEXT NOT NULL, -- 通知类型：'medication_reminder', 'missed_medication', 'vital_signs_alert', 'system'
  related_type TEXT, -- 关联数据类型：'medication_record', 'appointment', 'vital_signs'
  related_id INTEGER, -- 关联数据ID
  priority TEXT DEFAULT 'normal', -- 优先级：'low', 'normal', 'high', 'urgent'
  escalation_level INTEGER DEFAULT 0, -- 升级级别：0=第一次, 1=第二次, 2=第三次...
  message TEXT, -- 通知内容
  sent_successfully INTEGER DEFAULT 1, -- 是否发送成功：0=失败, 1=成功
  channel TEXT DEFAULT 'websocket', -- 发送渠道：'websocket', 'sms', 'email', 'push'
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id)
);

-- 确认服药操作锁表（用于防重复点击和并发控制）
CREATE TABLE IF NOT EXISTS medication_confirmation_locks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  reminder_id INTEGER NOT NULL,
  scheduled_date DATE NOT NULL,
  scheduled_time TEXT NOT NULL,
  locked_by INTEGER, -- 锁定人用户ID
  locked_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  expires_at DATETIME NOT NULL, -- 锁过期时间（防止死锁）
  FOREIGN KEY (reminder_id) REFERENCES medication_reminders(id)
);

-- 插入测试数据
-- 家属测试用户
INSERT INTO users (username, password, role, name, phone) VALUES 
('family1', '$2a$10$rQZ8Xq3w5e6r7t8y9u0i1o2p3a4s5d6f7g8h9j0k1l2m3n4b5v6', 'family', '张三', '13800138001');

-- 护工测试用户
INSERT INTO users (username, password, role, name, phone) VALUES 
('caregiver1', '$2a$10$rQZ8Xq3w5e6r7t8y9u0i1o2p3a4s5d6f7g8h9j0k1l2m3n4b5v6', 'caregiver', '李护工', '13800138002');

-- 医护人员测试用户
INSERT INTO users (username, password, role, name, phone) VALUES 
('medical1', '$2a$10$rQZ8Xq3w5e6r7t8y9u0i1o2p3a4s5d6f7g8h9j0k1l2m3n4b5v6', 'medical', '王医生', '13800138003');

-- 家属信息
INSERT INTO family_members (user_id, relation, address) VALUES 
(1, '儿子', '北京市朝阳区幸福小区1号楼101室');

-- 护工信息
INSERT INTO caregivers (user_id, certification, experience, skills, bio) VALUES 
(2, '高级护理师证书', 5, '日常照料、康复护理、心理疏导', '从事养老护理工作5年，经验丰富，耐心细致。');

-- 医护人员信息
INSERT INTO medical_staff (user_id, department, title, license_number, specialty) VALUES 
(3, '内科', '主治医师', '110101202001011234', '老年慢性病、心血管疾病');
