let currentRole = 'family';

const Validators = {
  username: function(value) {
    if (!value || value.trim() === '') {
      return { valid: false, message: '用户名不能为空' };
    }
    if (value.length < 2) {
      return { valid: false, message: '用户名长度不能少于2个字符' };
    }
    if (value.length > 20) {
      return { valid: false, message: '用户名长度不能超过20个字符' };
    }
    if (!/^[a-zA-Z0-9_\u4e00-\u9fa5]+$/.test(value)) {
      return { valid: false, message: '用户名只能包含字母、数字、下划线和中文' };
    }
    return { valid: true };
  },

  password: function(value) {
    if (!value || value === '') {
      return { valid: false, message: '密码不能为空' };
    }
    if (value.length < 6) {
      return { valid: false, message: '密码长度不能少于6个字符' };
    }
    if (value.length > 50) {
      return { valid: false, message: '密码长度不能超过50个字符' };
    }
    if (!/[a-zA-Z]/.test(value)) {
      return { valid: false, message: '密码必须包含至少一个字母' };
    }
    if (!/[0-9]/.test(value)) {
      return { valid: false, message: '密码必须包含至少一个数字' };
    }
    return { valid: true };
  },

  passwordStrength: function(value) {
    if (!value) return { score: 0, level: 'weak', message: '请输入密码' };
    
    if (value.length < 6) {
      return { score: 0, level: 'weak', message: '密码长度不能少于6个字符' };
    }
    
    const hasLetter = /[a-zA-Z]/.test(value);
    const hasNumber = /[0-9]/.test(value);
    
    if (!hasLetter) {
      return { score: 1, level: 'weak', message: '密码必须包含至少一个字母' };
    }
    if (!hasNumber) {
      return { score: 2, level: 'weak', message: '密码必须包含至少一个数字' };
    }
    
    let score = 3;
    if (value.length >= 8) score += 1;
    if (value.length >= 12) score += 1;
    if (/[a-z]/.test(value)) score += 1;
    if (/[A-Z]/.test(value)) score += 1;
    if (/[^a-zA-Z0-9]/.test(value)) score += 1;

    let level, message;
    if (score <= 4) {
      level = 'weak';
      message = '密码强度较弱，建议增加长度、大小写和特殊字符';
    } else if (score <= 6) {
      level = 'medium';
      message = '密码强度一般，建议增加特殊字符或大小写';
    } else {
      level = 'strong';
      message = '密码强度良好';
    }

    return { score, level, message };
  },

  name: function(value, fieldName = '姓名') {
    if (!value || value.trim() === '') {
      return { valid: false, message: fieldName + '不能为空' };
    }
    if (value.length > 50) {
      return { valid: false, message: fieldName + '长度不能超过50个字符' };
    }
    return { valid: true };
  },

  phone: function(value, required = false) {
    if (!value || value.trim() === '') {
      if (required) {
        return { valid: false, message: '手机号不能为空' };
      }
      return { valid: true };
    }
    if (!/^1[3-9]\d{9}$/.test(value)) {
      return { valid: false, message: '请输入正确的手机号格式' };
    }
    return { valid: true };
  },

  email: function(value, required = false) {
    if (!value || value.trim() === '') {
      if (required) {
        return { valid: false, message: '邮箱不能为空' };
      }
      return { valid: true };
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      return { valid: false, message: '请输入正确的邮箱格式' };
    }
    if (value.length > 100) {
      return { valid: false, message: '邮箱长度不能超过100个字符' };
    }
    return { valid: true };
  },

  idCard: function(value, required = false) {
    if (!value || value.trim() === '') {
      if (required) {
        return { valid: false, message: '身份证号不能为空' };
      }
      return { valid: true };
    }
    if (!/^[1-9]\d{5}(18|19|20)\d{2}(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])\d{3}[\dXx]$/.test(value)) {
      return { valid: false, message: '请输入正确的身份证号格式' };
    }
    return { valid: true };
  },

  age: function(value, required = false) {
    if (!value || value === '') {
      if (required) {
        return { valid: false, message: '年龄不能为空' };
      }
      return { valid: true };
    }
    const num = parseInt(value);
    if (isNaN(num)) {
      return { valid: false, message: '年龄必须是数字' };
    }
    if (num < 0 || num > 150) {
      return { valid: false, message: '年龄必须在0-150岁之间' };
    }
    return { valid: true };
  },

  number: function(value, min = null, max = null, fieldName = '数值', required = false) {
    if (!value || value === '') {
      if (required) {
        return { valid: false, message: fieldName + '不能为空' };
      }
      return { valid: true };
    }
    const num = parseFloat(value);
    if (isNaN(num)) {
      return { valid: false, message: fieldName + '必须是数字' };
    }
    if (min !== null && num < min) {
      return { valid: false, message: fieldName + '不能小于' + min };
    }
    if (max !== null && num > max) {
      return { valid: false, message: fieldName + '不能大于' + max };
    }
    return { valid: true };
  },

  date: function(value, required = false) {
    if (!value || value === '') {
      if (required) {
        return { valid: false, message: '日期不能为空' };
      }
      return { valid: true };
    }
    const date = new Date(value);
    if (isNaN(date.getTime())) {
      return { valid: false, message: '请输入正确的日期格式' };
    }
    return { valid: true };
  },

  futureDate: function(value, required = false) {
    const dateResult = this.date(value, required);
    if (!dateResult.valid) return dateResult;
    
    if (!value || value === '') return { valid: true };
    
    const selectedDate = new Date(value);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    selectedDate.setHours(0, 0, 0, 0);
    
    if (selectedDate < today) {
      return { valid: false, message: '不能选择过去的日期' };
    }
    return { valid: true };
  },

  time: function(dateValue, timeValue, required = false) {
    if (!timeValue || timeValue === '') {
      if (required) {
        return { valid: false, message: '时间不能为空' };
      }
      return { valid: true };
    }
    
    if (!dateValue || dateValue === '') {
      return { valid: true };
    }
    
    const selectedDate = new Date(dateValue);
    const today = new Date();
    selectedDate.setHours(0, 0, 0, 0);
    today.setHours(0, 0, 0, 0);
    
    if (selectedDate.getTime() === today.getTime()) {
      const [hours, minutes] = timeValue.split(':').map(Number);
      const now = new Date();
      const currentMinutes = now.getHours() * 60 + now.getMinutes();
      const selectedMinutes = hours * 60 + minutes;
      
      if (selectedMinutes <= currentMinutes) {
        return { valid: false, message: '不能选择过去的时间' };
      }
    }
    
    return { valid: true };
  },

  text: function(value, maxLength = 500, fieldName = '内容', required = false) {
    if (!value || value.trim() === '') {
      if (required) {
        return { valid: false, message: fieldName + '不能为空' };
      }
      return { valid: true };
    }
    if (value.length > maxLength) {
      return { valid: false, message: fieldName + '长度不能超过' + maxLength + '个字符' };
    }
    return { valid: true };
  },

  select: function(value, fieldName = '选择项') {
    if (!value || value === '') {
      return { valid: false, message: '请选择' + fieldName };
    }
    return { valid: true };
  }
};

function validateField(field, rules) {
  const value = field.value;
  let result = { valid: true };
  
  for (const rule of rules) {
    const validator = Validators[rule.type];
    if (validator) {
      const params = rule.params || [];
      result = validator(value, ...params);
      if (!result.valid) {
        showFieldError(field, result.message);
        return result;
      }
    }
  }
  
  clearFieldError(field);
  return result;
}

function showFieldError(field, message) {
  clearFieldError(field);
  
  field.style.borderColor = '#ff416c';
  
  const errorDiv = document.createElement('div');
  errorDiv.className = 'field-error';
  errorDiv.innerHTML = `<i class="fas fa-exclamation-circle"></i> ${message}`;
  errorDiv.style.cssText = `
    color: #ff416c;
    font-size: 12px;
    margin-top: 5px;
    display: flex;
    align-items: center;
    gap: 5px;
  `;
  
  const formGroup = field.closest('.form-group');
  if (formGroup) {
    formGroup.appendChild(errorDiv);
  }
  
  field.classList.add('field-error-input');
  
  field.addEventListener('input', function onInput() {
    clearFieldError(field);
    field.removeEventListener('input', onInput);
  }, { once: true });
}

function clearFieldError(field) {
  field.style.borderColor = '';
  field.classList.remove('field-error-input');
  
  const formGroup = field.closest('.form-group');
  if (formGroup) {
    const existingErrors = formGroup.querySelectorAll('.field-error');
    existingErrors.forEach(err => err.remove());
  }
}

function validateForm(formElement, fieldRules) {
  let isValid = true;
  
  for (const [fieldId, rules] of Object.entries(fieldRules)) {
    const field = formElement.querySelector(fieldId);
    if (field) {
      const result = validateField(field, rules);
      if (!result.valid) {
        isValid = false;
      }
    }
  }
  
  return isValid;
}

function getTodayDateString() {
  const today = new Date();
  return today.toISOString().split('T')[0];
}

function getMinTimeForToday() {
  const now = new Date();
  const hours = now.getHours();
  const minutes = now.getMinutes() + 1;
  
  if (minutes >= 60) {
    return (hours + 1).toString().padStart(2, '0') + ':00';
  }
  
  return hours.toString().padStart(2, '0') + ':' + minutes.toString().padStart(2, '0');
}

function restrictFutureDates(dateInputs, timeInputs = []) {
  const today = getTodayDateString();
  
  let dates = dateInputs || [
    document.getElementById('appointment-date'),
    document.getElementById('record-service-date')
  ];
  let times = timeInputs || [
    document.getElementById('appointment-time'),
    document.getElementById('record-start-time'),
    document.getElementById('record-end-time')
  ];
  
  dates = dates.filter(d => d !== null);
  times = times.filter(t => t !== null);
  
  dates.forEach(dateInput => {
    if (dateInput) {
      dateInput.min = today;
      dateInput.value = today;
      
      dateInput.addEventListener('change', function() {
        const selectedDate = this.value;
        times.forEach(timeInput => {
          if (timeInput && selectedDate === today) {
            timeInput.min = getMinTimeForToday();
          } else if (timeInput) {
            timeInput.min = '';
          }
        });
      });
    }
  });
  
  const appointmentDate = document.getElementById('appointment-date');
  const appointmentTime = document.getElementById('appointment-time');
  if (appointmentDate && appointmentTime) {
    if (appointmentDate.value === today) {
      appointmentTime.min = getMinTimeForToday();
    }
  }
}

function setButtonLoading(button, loadingText = '处理中...') {
  if (!button) return;
  button.dataset.originalText = button.innerHTML;
  button.disabled = true;
  button.style.opacity = '0.7';
  button.style.cursor = 'not-allowed';
  button.innerHTML = `<i class="fas fa-spinner fa-spin"></i> ${loadingText}`;
}

function resetButtonState(button) {
  if (!button) return;
  button.disabled = false;
  button.style.opacity = '';
  button.style.cursor = '';
  if (button.dataset.originalText) {
    button.innerHTML = button.dataset.originalText;
  }
}

function disableForm(formElement) {
  if (!formElement) return;
  const submitButton = formElement.querySelector('button[type="submit"]') || 
                        formElement.querySelector('button:not([type])');
  if (submitButton) {
    setButtonLoading(submitButton);
  }
  const inputs = formElement.querySelectorAll('input, select, textarea, button');
  inputs.forEach(input => {
    if (input.type !== 'hidden') {
      input.disabled = true;
    }
  });
}

function enableForm(formElement) {
  if (!formElement) return;
  const submitButton = formElement.querySelector('button[type="submit"]') || 
                        formElement.querySelector('button:not([type])');
  if (submitButton) {
    resetButtonState(submitButton);
  }
  const inputs = formElement.querySelectorAll('input, select, textarea, button');
  inputs.forEach(input => {
    if (input.type !== 'hidden') {
      input.disabled = false;
    }
  });
}

document.addEventListener('DOMContentLoaded', () => {
  initRoleSelector();
  initLoginForm();
  initRegisterForm();
  initPageNavigation();
  
  if (isAuthenticated()) {
    redirectToDashboard();
  }
});

function showToast(message, type = 'info') {
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.textContent = message;
  document.body.appendChild(toast);

  setTimeout(() => {
    toast.style.animation = 'toastSlideIn 0.3s ease reverse';
    setTimeout(() => toast.remove(), 300);
  }, 3000);
}

function initRoleSelector() {
  document.querySelectorAll('.role-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      btn.parentElement.querySelectorAll('.role-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentRole = btn.dataset.role;
    });
  });
}

function initPageNavigation() {
  const showRegister = document.getElementById('show-register');
  const showLogin = document.getElementById('show-login');
  const loginPage = document.getElementById('login-page');
  const registerPage = document.getElementById('register-page');

  if (showRegister) {
    showRegister.addEventListener('click', (e) => {
      e.preventDefault();
      loginPage.classList.add('hidden');
      registerPage.classList.remove('hidden');
    });
  }

  if (showLogin) {
    showLogin.addEventListener('click', (e) => {
      e.preventDefault();
      registerPage.classList.add('hidden');
      loginPage.classList.remove('hidden');
    });
  }
}

function initLoginForm() {
  const form = document.getElementById('login-form');
  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const fieldRules = {
      '#login-username': [{ type: 'username' }],
      '#login-password': [{ type: 'password' }]
    };

    if (!validateForm(form, fieldRules)) {
      return;
    }
    
    const username = document.getElementById('login-username').value.trim();
    const password = document.getElementById('login-password').value;

    disableForm(form);
    
    try {
      const response = await authApi.login(username, password);
      
      if (response.success) {
        setToken(response.data.token);
        setUser(response.data.user);
        
        showToast('登录成功！', 'success');
        
        setTimeout(() => {
          redirectToDashboard();
        }, 500);
      }
    } catch (error) {
      showToast(error.message || '登录失败，请检查用户名和密码', 'error');
      enableForm(form);
    }
  });
}

function initRegisterForm() {
  const form = document.getElementById('register-form');
  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const fieldRules = {
      '#register-username': [{ type: 'username' }],
      '#register-name': [{ type: 'name', params: ['姓名'] }],
      '#register-phone': [{ type: 'phone', params: [false] }],
      '#register-email': [{ type: 'email', params: [false] }],
      '#register-password': [{ type: 'password' }]
    };

    if (!validateForm(form, fieldRules)) {
      return;
    }
    
    const username = document.getElementById('register-username').value.trim();
    const name = document.getElementById('register-name').value.trim();
    const phone = document.getElementById('register-phone').value.trim();
    const email = document.getElementById('register-email').value.trim();
    const password = document.getElementById('register-password').value;
    const confirmPassword = document.getElementById('register-confirm-password').value;

    const passwordField = document.getElementById('register-password');
    const confirmField = document.getElementById('register-confirm-password');
    
    if (password !== confirmPassword) {
      showFieldError(confirmField, '两次输入的密码不一致');
      return;
    }

    const strengthResult = Validators.passwordStrength(password);
    if (strengthResult.level === 'weak') {
      showFieldError(passwordField, strengthResult.message);
      return;
    }

    disableForm(form);

    try {
      const response = await authApi.register({
        username,
        password,
        role: currentRole,
        name,
        phone: phone || null,
        email: email || null
      });

      if (response.success) {
        showToast('注册成功！请登录', 'success');
        
        document.getElementById('register-page').classList.add('hidden');
        document.getElementById('login-page').classList.remove('hidden');
        
        document.getElementById('login-username').value = username;
        document.getElementById('register-form').reset();
        enableForm(form);
      }
    } catch (error) {
      showToast(error.message || '注册失败，请重试', 'error');
      enableForm(form);
    }
  });

  const passwordField = document.getElementById('register-password');
  if (passwordField) {
    passwordField.addEventListener('input', function() {
      const strengthResult = Validators.passwordStrength(this.value);
      let existingHint = this.parentElement.querySelector('.password-strength-hint');
      if (!existingHint) {
        existingHint = document.createElement('div');
        existingHint.className = 'password-strength-hint';
        existingHint.style.cssText = `
          font-size: 12px;
          margin-top: 5px;
          display: flex;
          align-items: center;
          gap: 5px;
        `;
        this.parentElement.appendChild(existingHint);
      }
      
      let color, icon;
      switch (strengthResult.level) {
        case 'strong':
          color = '#11998e';
          icon = 'fa-check-circle';
          break;
        case 'medium':
          color = '#f093fb';
          icon = 'fa-exclamation-circle';
          break;
        default:
          color = '#ff416c';
          icon = 'fa-times-circle';
      }
      
      existingHint.style.color = color;
      existingHint.innerHTML = `<i class="fas ${icon}"></i> ${strengthResult.message}`;
    });
  }
}

function redirectToDashboard() {
  const role = getRole();
  if (!role) {
    return;
  }

  let dashboardUrl = '';
  switch (role) {
    case 'family':
      dashboardUrl = 'family-dashboard.html';
      break;
    case 'caregiver':
      dashboardUrl = 'caregiver-dashboard.html';
      break;
    case 'medical':
      dashboardUrl = 'medical-dashboard.html';
      break;
    default:
      dashboardUrl = 'index.html';
  }

  window.location.href = dashboardUrl;
}

function checkAuth() {
  if (!isAuthenticated()) {
    window.location.href = 'index.html';
    return false;
  }
  return true;
}

function initDashboard() {
  if (!checkAuth()) return;
  
  updateUserInfo();
  initLogout();
}

function updateUserInfo() {
  const user = getUser();
  if (!user) return;

  const userInfoElements = document.querySelectorAll('.user-info .user-name');
  const userRoleElements = document.querySelectorAll('.user-info .user-role');

  const roleNames = {
    'family': '家属',
    'caregiver': '护工',
    'medical': '医护人员'
  };

  userInfoElements.forEach(el => {
    if (el) el.textContent = user.name || user.username;
  });

  userRoleElements.forEach(el => {
    if (el) el.textContent = roleNames[user.role] || user.role;
  });
}

function initLogout() {
  const logoutLinks = document.querySelectorAll('[data-action="logout"]');
  logoutLinks.forEach(link => {
    if (link) {
      link.addEventListener('click', (e) => {
        e.preventDefault();
        authApi.logout();
        showToast('已退出登录', 'info');
        setTimeout(() => {
          window.location.href = 'index.html';
        }, 300);
      });
    }
  });
}

function getStatusBadgeClass(status) {
  const statusClasses = {
    'pending': 'badge-pending',
    'confirmed': 'badge-confirmed',
    'in_progress': 'badge-in-progress',
    'completed': 'badge-completed',
    'cancelled': 'badge-cancelled',
    'available': 'badge-available',
    'busy': 'badge-busy'
  };
  return statusClasses[status] || '';
}

function getStatusText(status) {
  const statusTexts = {
    'pending': '待确认',
    'confirmed': '已确认',
    'in_progress': '进行中',
    'completed': '已完成',
    'cancelled': '已取消',
    'available': '可用',
    'busy': '忙碌'
  };
  return statusTexts[status] || status;
}

function getServiceTypeText(type) {
  const types = {
    'daily_care': '日常照料',
    'medical_care': '医疗护理',
    'companionship': '陪伴服务',
    'housekeeping': '家政服务'
  };
  return types[type] || type;
}

function formatDate(dateStr) {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  return date.toLocaleDateString('zh-CN');
}

function formatDateTime(dateTimeStr) {
  if (!dateTimeStr) return '';
  const date = new Date(dateTimeStr);
  return date.toLocaleString('zh-CN');
}
