const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { get, run } = require('../database/db');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();
const JWT_SECRET = process.env.JWT_SECRET || 'community_care_jwt_secret_key_2024';

// 注册
router.post('/register', async (req, res) => {
  try {
    const { username, password, role, name, phone, email } = req.body;

    if (!username || !password || !role || !name) {
      return res.status(400).json({
        success: false,
        message: '请填写必要信息：用户名、密码、角色、姓名'
      });
    }

    // 检查角色是否合法
    const validRoles = ['family', 'caregiver', 'medical'];
    if (!validRoles.includes(role)) {
      return res.status(400).json({
        success: false,
        message: '角色类型无效，必须是 family、caregiver 或 medical'
      });
    }

    // 检查用户名是否已存在
    const existingUser = await get('SELECT * FROM users WHERE username = ?', [username]);
    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: '用户名已存在'
      });
    }

    // 密码强度校验
    const passwordCheck = validatePasswordStrength(password);
    if (!passwordCheck.valid) {
      return res.status(400).json({
        success: false,
        message: passwordCheck.message
      });
    }

    // 密码加密
    const saltRounds = 10;
    const hashedPassword = await bcrypt.hash(password, saltRounds);

    // 插入用户
    const result = await run(
      'INSERT INTO users (username, password, role, name, phone, email) VALUES (?, ?, ?, ?, ?, ?)',
      [username, hashedPassword, role, name, phone, email]
    );

    // 根据角色插入对应的详细信息表
    if (role === 'family') {
      await run(
        'INSERT INTO family_members (user_id) VALUES (?)',
        [result.id]
      );
    } else if (role === 'caregiver') {
      await run(
        'INSERT INTO caregivers (user_id) VALUES (?)',
        [result.id]
      );
    } else if (role === 'medical') {
      await run(
        'INSERT INTO medical_staff (user_id) VALUES (?)',
        [result.id]
      );
    }

    res.status(201).json({
      success: true,
      message: '注册成功',
      data: {
        id: result.id,
        username,
        name,
        role
      }
    });
  } catch (error) {
    console.error('注册错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器内部错误',
      error: error.message
    });
  }
});

// 登录
router.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({
        success: false,
        message: '请输入用户名和密码'
      });
    }

    // 查找用户
    const user = await get('SELECT * FROM users WHERE username = ?', [username]);
    if (!user) {
      return res.status(401).json({
        success: false,
        message: '用户名或密码错误'
      });
    }

    // 验证密码
    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: '用户名或密码错误'
      });
    }

    // 生成JWT Token
    const token = jwt.sign(
      {
        id: user.id,
        username: user.username,
        role: user.role
      },
      JWT_SECRET,
      { expiresIn: '24h' }
    );

    // 获取用户详细信息
    let userInfo = {
      id: user.id,
      username: user.username,
      name: user.name,
      role: user.role,
      phone: user.phone,
      email: user.email,
      avatar: user.avatar
    };

    // 根据角色获取额外信息
    if (user.role === 'family') {
      const familyInfo = await get('SELECT * FROM family_members WHERE user_id = ?', [user.id]);
      userInfo = { ...userInfo, ...familyInfo };
    } else if (user.role === 'caregiver') {
      const caregiverInfo = await get('SELECT * FROM caregivers WHERE user_id = ?', [user.id]);
      userInfo = { ...userInfo, ...caregiverInfo };
    } else if (user.role === 'medical') {
      const medicalInfo = await get('SELECT * FROM medical_staff WHERE user_id = ?', [user.id]);
      userInfo = { ...userInfo, ...medicalInfo };
    }

    res.json({
      success: true,
      message: '登录成功',
      data: {
        token,
        user: userInfo
      }
    });
  } catch (error) {
    console.error('登录错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器内部错误',
      error: error.message
    });
  }
});

// 获取当前用户信息
router.get('/profile', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.id;
    const user = await get('SELECT * FROM users WHERE id = ?', [userId]);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: '用户不存在'
      });
    }

    let userInfo = {
      id: user.id,
      username: user.username,
      name: user.name,
      role: user.role,
      phone: user.phone,
      email: user.email,
      avatar: user.avatar
    };

    // 根据角色获取额外信息
    if (user.role === 'family') {
      const familyInfo = await get('SELECT * FROM family_members WHERE user_id = ?', [user.id]);
      userInfo = { ...userInfo, ...familyInfo };
    } else if (user.role === 'caregiver') {
      const caregiverInfo = await get('SELECT * FROM caregivers WHERE user_id = ?', [user.id]);
      userInfo = { ...userInfo, ...caregiverInfo };
    } else if (user.role === 'medical') {
      const medicalInfo = await get('SELECT * FROM medical_staff WHERE user_id = ?', [user.id]);
      userInfo = { ...userInfo, ...medicalInfo };
    }

    res.json({
      success: true,
      data: userInfo
    });
  } catch (error) {
    console.error('获取用户信息错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器内部错误',
      error: error.message
    });
  }
});

// 更新用户信息
router.put('/profile', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.id;
    const { name, phone, email, avatar, relation, address, emergency_contact, emergency_phone } = req.body;

    // 更新用户基本信息
    const updateFields = [];
    const updateValues = [];

    if (name) {
      updateFields.push('name = ?');
      updateValues.push(name);
    }
    if (phone) {
      updateFields.push('phone = ?');
      updateValues.push(phone);
    }
    if (email) {
      updateFields.push('email = ?');
      updateValues.push(email);
    }
    if (avatar) {
      updateFields.push('avatar = ?');
      updateValues.push(avatar);
    }

    if (updateFields.length > 0) {
      updateFields.push('updated_at = CURRENT_TIMESTAMP');
      updateValues.push(userId);

      await run(
        `UPDATE users SET ${updateFields.join(', ')} WHERE id = ?`,
        updateValues
      );
    }

    // 根据角色更新额外信息
    const user = await get('SELECT * FROM users WHERE id = ?', [userId]);
    
    if (user.role === 'family') {
      const familyFields = [];
      const familyValues = [];

      if (relation) {
        familyFields.push('relation = ?');
        familyValues.push(relation);
      }
      if (address) {
        familyFields.push('address = ?');
        familyValues.push(address);
      }
      if (emergency_contact) {
        familyFields.push('emergency_contact = ?');
        familyValues.push(emergency_contact);
      }
      if (emergency_phone) {
        familyFields.push('emergency_phone = ?');
        familyValues.push(emergency_phone);
      }

      if (familyFields.length > 0) {
        familyFields.push('updated_at = CURRENT_TIMESTAMP');
        familyValues.push(userId);

        await run(
          `UPDATE family_members SET ${familyFields.join(', ')} WHERE user_id = ?`,
          familyValues
        );
      }
    }

    res.json({
      success: true,
      message: '个人信息更新成功'
    });
  } catch (error) {
    console.error('更新用户信息错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器内部错误',
      error: error.message
    });
  }
});

// 密码强度验证函数
function validatePasswordStrength(password) {
  if (!password || password.length < 6) {
    return { valid: false, message: '密码长度至少为6位' };
  }
  if (password.length > 50) {
    return { valid: false, message: '密码长度不能超过50位' };
  }
  
  const hasLetter = /[a-zA-Z]/.test(password);
  const hasNumber = /[0-9]/.test(password);
  const hasSpecial = /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password);
  
  if (!hasLetter) {
    return { valid: false, message: '密码必须包含至少一个字母', level: 'weak' };
  }
  
  const hasLower = /[a-z]/.test(password);
  const hasUpper = /[A-Z]/.test(password);
  
  if (!hasNumber) {
    return { valid: false, message: '密码必须包含至少一个数字', level: 'weak' };
  }
  
  const strength = {
    weak: !hasSpecial && (!hasLower || !hasUpper),
    medium: hasSpecial || (hasLower && hasUpper),
    strong: hasSpecial && hasLower && hasUpper
  };
  
  return { 
    valid: true, 
    message: strength.strong ? '密码强度：强' : strength.medium ? '密码强度：中' : '密码强度：弱',
    level: strength.strong ? 'strong' : strength.medium ? 'medium' : 'weak'
  };
}

// 修改密码
router.put('/password', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.id;
    const { oldPassword, newPassword } = req.body;

    if (!oldPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        message: '请输入旧密码和新密码'
      });
    }

    // 密码强度校验
    const passwordCheck = validatePasswordStrength(newPassword);
    if (!passwordCheck.valid) {
      return res.status(400).json({
        success: false,
        message: passwordCheck.message
      });
    }

    // 获取用户当前密码
    const user = await get('SELECT * FROM users WHERE id = ?', [userId]);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: '用户不存在'
      });
    }

    // 验证旧密码
    const isPasswordValid = await bcrypt.compare(oldPassword, user.password);
    if (!isPasswordValid) {
      return res.status(400).json({
        success: false,
        message: '旧密码错误'
      });
    }

    // 检查新旧密码是否相同
    const isSamePassword = await bcrypt.compare(newPassword, user.password);
    if (isSamePassword) {
      return res.status(400).json({
        success: false,
        message: '新密码不能与旧密码相同'
      });
    }

    // 加密新密码
    const saltRounds = 10;
    const hashedPassword = await bcrypt.hash(newPassword, saltRounds);

    // 更新密码
    await run(
      'UPDATE users SET password = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [hashedPassword, userId]
    );

    res.json({
      success: true,
      message: '密码修改成功'
    });
  } catch (error) {
    console.error('修改密码错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器内部错误',
      error: error.message
    });
  }
});

module.exports = router;
