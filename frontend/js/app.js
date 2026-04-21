let currentRole = 'family';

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
    
    const username = document.getElementById('login-username').value.trim();
    const password = document.getElementById('login-password').value;

    if (!username || !password) {
      showToast('请输入用户名和密码', 'error');
      return;
    }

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
    }
  });
}

function initRegisterForm() {
  const form = document.getElementById('register-form');
  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const username = document.getElementById('register-username').value.trim();
    const name = document.getElementById('register-name').value.trim();
    const phone = document.getElementById('register-phone').value.trim();
    const email = document.getElementById('register-email').value.trim();
    const password = document.getElementById('register-password').value;
    const confirmPassword = document.getElementById('register-confirm-password').value;

    if (!username || !name || !password || !confirmPassword) {
      showToast('请填写所有必填项', 'error');
      return;
    }

    if (password !== confirmPassword) {
      showToast('两次输入的密码不一致', 'error');
      return;
    }

    if (password.length < 6) {
      showToast('密码长度至少为6位', 'error');
      return;
    }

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
      }
    } catch (error) {
      showToast(error.message || '注册失败，请重试', 'error');
    }
  });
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
