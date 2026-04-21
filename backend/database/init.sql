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
