let eldersData = [];
let appointmentsData = [];
let currentAppointmentStatus = 'all';

document.addEventListener('DOMContentLoaded', () => {
  initDashboard();
  initTabs();
  initModals();
  loadAllData();
  initForms();
});

function initTabs() {
  document.querySelectorAll('.nav-link[data-tab]').forEach(link => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      const tab = link.dataset.tab;
      
      document.querySelectorAll('.nav-link[data-tab]').forEach(l => l.classList.remove('active'));
      link.classList.add('active');
      
      document.querySelectorAll('.tab-content').forEach(tc => tc.classList.remove('active'));
      document.getElementById(`tab-${tab}`).classList.add('active');
      
      loadTabData(tab);
    });
  });

  document.querySelectorAll('.tab-btn[data-status]').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab-btn[data-status]').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentAppointmentStatus = btn.dataset.status;
      renderAppointmentsList();
    });
  });
}

function loadTabData(tab) {
  switch (tab) {
    case 'dashboard':
      loadDashboardStats();
      loadRecentAppointments();
      break;
    case 'elders':
      loadEldersList();
      break;
    case 'appointments':
      loadAppointmentsList();
      break;
    case 'records':
      loadServiceRecords();
      break;
    case 'profile':
      loadProfile();
      break;
  }
}

function loadAllData() {
  loadDashboardStats();
  loadRecentAppointments();
}

async function loadDashboardStats() {
  try {
    const [eldersResponse, appointmentsResponse, recordsResponse] = await Promise.all([
      eldersApi.getAll(),
      appointmentsApi.getAll(),
      serviceRecordsApi.getAll()
    ]);

    const elders = eldersResponse.data || [];
    const appointments = appointmentsResponse.data || [];
    const records = recordsResponse.data || [];

    const confirmedCount = appointments.filter(a => a.status === 'confirmed' || a.status === 'in_progress').length;
    const pendingCount = appointments.filter(a => a.status === 'pending').length;

    document.getElementById('stat-elders-count').textContent = elders.length;
    document.getElementById('stat-confirmed-appointments').textContent = confirmedCount;
    document.getElementById('stat-pending-appointments').textContent = pendingCount;
    document.getElementById('stat-records-count').textContent = records.length;
  } catch (error) {
    console.error('加载统计数据失败:', error);
  }
}

async function loadRecentAppointments() {
  try {
    const response = await appointmentsApi.getAll();
    const appointments = response.data || [];
    
    appointmentsData = appointments;
    renderRecentAppointments(appointments.slice(0, 5));
  } catch (error) {
    console.error('加载最近预约失败:', error);
  }
}

function renderRecentAppointments(appointments) {
  const container = document.getElementById('recent-appointments-list');
  
  if (!appointments || appointments.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <i class="fas fa-calendar"></i>
        <p>暂无预约记录</p>
      </div>
    `;
    return;
  }

  container.innerHTML = appointments.map(apt => `
    <div class="list-group-item">
      <div class="item-info">
        <div class="item-title">${apt.elder_name || '未命名老人'} - ${getServiceTypeText(apt.service_type)}</div>
        <div class="item-meta">
          <span><i class="fas fa-calendar"></i> ${formatDate(apt.service_date)}</span>
          <span><i class="fas fa-clock"></i> ${apt.service_time}</span>
          <span class="badge ${getStatusBadgeClass(apt.status)}">${getStatusText(apt.status)}</span>
        </div>
      </div>
      <div class="item-actions">
        <button class="btn btn-secondary btn-sm" onclick="viewAppointmentDetail(${apt.id})">
          <i class="fas fa-eye"></i> 详情
        </button>
      </div>
    </div>
  `).join('');
}

async function loadEldersList() {
  try {
    const response = await eldersApi.getAll();
    eldersData = response.data || [];
    renderEldersList();
  } catch (error) {
    console.error('加载老人列表失败:', error);
    showToast('加载老人列表失败', 'error');
  }
}

function renderEldersList() {
  const container = document.getElementById('elders-list');
  
  if (!eldersData || eldersData.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <i class="fas fa-user-plus"></i>
        <p>暂无老人信息</p>
        <button class="btn btn-primary btn-sm" onclick="openElderModal()">
          <i class="fas fa-plus"></i> 添加第一位老人
        </button>
      </div>
    `;
    return;
  }

  container.innerHTML = eldersData.map(elder => `
    <div class="list-group-item">
      <div class="item-info">
        <div class="item-title">
          <i class="fas fa-user-circle" style="color: #667eea; margin-right: 8px;"></i>
          ${elder.name}
          ${elder.age ? `<span style="color: #999; font-weight: normal;">(${elder.age}岁)</span>` : ''}
        </div>
        <div class="item-meta">
          ${elder.gender ? `<span><i class="fas fa-${elder.gender === 'male' ? 'mars' : 'venus'}"></i> ${elder.gender === 'male' ? '男' : '女'}</span>` : ''}
          ${elder.phone ? `<span><i class="fas fa-phone"></i> ${elder.phone}</span>` : ''}
          ${elder.health_status ? `<span><i class="fas fa-heartbeat"></i> ${elder.health_status.substring(0, 20)}${elder.health_status.length > 20 ? '...' : ''}</span>` : ''}
        </div>
      </div>
      <div class="item-actions">
        <button class="btn btn-secondary btn-sm" onclick="editElder(${elder.id})">
          <i class="fas fa-edit"></i> 编辑
        </button>
        <button class="btn btn-danger btn-sm" onclick="deleteElder(${elder.id})">
          <i class="fas fa-trash"></i> 删除
        </button>
      </div>
    </div>
  `).join('');
}

async function loadAppointmentsList() {
  try {
    const response = await appointmentsApi.getAll();
    appointmentsData = response.data || [];
    renderAppointmentsList();
  } catch (error) {
    console.error('加载预约列表失败:', error);
    showToast('加载预约列表失败', 'error');
  }
}

function renderAppointmentsList() {
  const container = document.getElementById('appointments-list');
  
  let filteredAppointments = appointmentsData;
  if (currentAppointmentStatus !== 'all') {
    filteredAppointments = appointmentsData.filter(a => a.status === currentAppointmentStatus);
  }

  if (!filteredAppointments || filteredAppointments.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <i class="fas fa-calendar"></i>
        <p>暂无预约记录</p>
      </div>
    `;
    return;
  }

  container.innerHTML = filteredAppointments.map(apt => `
    <div class="list-group-item">
      <div class="item-info">
        <div class="item-title">
          <i class="fas fa-calendar-check" style="color: #667eea; margin-right: 8px;"></i>
          ${apt.elder_name || '未命名老人'} - ${getServiceTypeText(apt.service_type)}
        </div>
        <div class="item-meta">
          <span><i class="fas fa-calendar"></i> ${formatDate(apt.service_date)}</span>
          <span><i class="fas fa-clock"></i> ${apt.service_time}</span>
          ${apt.caregiver_name ? `<span><i class="fas fa-user-nurse"></i> ${apt.caregiver_name}</span>` : ''}
          <span class="badge ${getStatusBadgeClass(apt.status)}">${getStatusText(apt.status)}</span>
        </div>
      </div>
      <div class="item-actions">
        <button class="btn btn-secondary btn-sm" onclick="viewAppointmentDetail(${apt.id})">
          <i class="fas fa-eye"></i> 详情
        </button>
        ${(apt.status === 'pending' || apt.status === 'confirmed') ? `
          <button class="btn btn-danger btn-sm" onclick="cancelAppointment(${apt.id})">
            <i class="fas fa-times"></i> 取消
          </button>
        ` : ''}
      </div>
    </div>
  `).join('');
}

async function viewAppointmentDetail(id) {
  try {
    const response = await appointmentsApi.getById(id);
    const apt = response.data;
    
    const content = document.getElementById('appointment-detail-content');
    content.innerHTML = `
      <div class="detail-section">
        <h4>基本信息</h4>
        <div class="detail-grid">
          <div class="detail-item">
            <span class="label">老人姓名</span>
            <span class="value">${apt.elder_name || '-'}</span>
          </div>
          <div class="detail-item">
            <span class="label">服务类型</span>
            <span class="value">${getServiceTypeText(apt.service_type)}</span>
          </div>
          <div class="detail-item">
            <span class="label">服务日期</span>
            <span class="value">${formatDate(apt.service_date)}</span>
          </div>
          <div class="detail-item">
            <span class="label">服务时间</span>
            <span class="value">${apt.service_time}</span>
          </div>
          <div class="detail-item">
            <span class="label">服务时长</span>
            <span class="value">${apt.duration || 60}分钟</span>
          </div>
          <div class="detail-item">
            <span class="label">订单状态</span>
            <span class="value"><span class="badge ${getStatusBadgeClass(apt.status)}">${getStatusText(apt.status)}</span></span>
          </div>
        </div>
      </div>
      ${apt.caregiver_name ? `
      <div class="detail-section">
        <h4>护工信息</h4>
        <div class="detail-grid">
          <div class="detail-item">
            <span class="label">护工姓名</span>
            <span class="value">${apt.caregiver_name || '-'}</span>
          </div>
          <div class="detail-item">
            <span class="label">联系电话</span>
            <span class="value">${apt.caregiver_phone || '-'}</span>
          </div>
        </div>
      </div>
      ` : ''}
      <div class="detail-section">
        <h4>老人信息</h4>
        <div class="detail-grid">
          <div class="detail-item">
            <span class="label">年龄</span>
            <span class="value">${apt.elder_age || '-'}岁</span>
          </div>
          <div class="detail-item">
            <span class="label">联系电话</span>
            <span class="value">${apt.elder_phone || '-'}</span>
          </div>
          <div class="detail-item">
            <span class="label">居住地址</span>
            <span class="value">${apt.elder_address || '-'}</span>
          </div>
        </div>
        ${apt.elder_health_status ? `
        <div class="detail-item" style="margin-top: 15px;">
          <span class="label">健康状况</span>
          <span class="value">${apt.elder_health_status}</span>
        </div>
        ` : ''}
        ${apt.elder_medical_history ? `
        <div class="detail-item" style="margin-top: 15px;">
          <span class="label">既往病史</span>
          <span class="value">${apt.elder_medical_history}</span>
        </div>
        ` : ''}
        ${apt.elder_dietary_restrictions ? `
        <div class="detail-item" style="margin-top: 15px;">
          <span class="label">饮食禁忌</span>
          <span class="value">${apt.elder_dietary_restrictions}</span>
        </div>
        ` : ''}
      </div>
      ${apt.notes ? `
      <div class="detail-section">
        <h4>备注</h4>
        <p style="color: #666;">${apt.notes}</p>
      </div>
      ` : ''}
    `;
    
    document.getElementById('appointment-detail-modal').classList.add('active');
  } catch (error) {
    console.error('获取预约详情失败:', error);
    showToast('获取预约详情失败', 'error');
  }
}

async function cancelAppointment(id) {
  if (!confirm('确定要取消这个预约吗？')) return;

  try {
    const response = await appointmentsApi.cancel(id);
    if (response.success) {
      showToast('预约已取消', 'success');
      loadAppointmentsList();
      loadDashboardStats();
    }
  } catch (error) {
    console.error('取消预约失败:', error);
    showToast(error.message || '取消预约失败', 'error');
  }
}

async function loadServiceRecords() {
  try {
    const response = await serviceRecordsApi.getAll();
    const records = response.data || [];
    renderServiceRecords(records);
  } catch (error) {
    console.error('加载服务记录失败:', error);
    showToast('加载服务记录失败', 'error');
  }
}

function renderServiceRecords(records) {
  const container = document.getElementById('service-records-list');
  
  if (!records || records.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <i class="fas fa-file-medical-alt"></i>
        <p>暂无服务记录</p>
      </div>
    `;
    return;
  }

  container.innerHTML = records.map(record => `
    <div class="list-group-item">
      <div class="item-info">
        <div class="item-title">
          <i class="fas fa-file-medical" style="color: #667eea; margin-right: 8px;"></i>
          ${record.elder_name || '未命名老人'} - ${getServiceTypeText(record.service_type || 'daily_care')}
        </div>
        <div class="item-meta">
          <span><i class="fas fa-calendar"></i> ${formatDate(record.service_date)}</span>
          <span><i class="fas fa-user-nurse"></i> ${record.caregiver_name || '-'}</span>
          ${record.health_status ? `<span><i class="fas fa-heartbeat"></i> ${record.health_status.substring(0, 20)}${record.health_status.length > 20 ? '...' : ''}</span>` : ''}
        </div>
      </div>
      <div class="item-actions">
        <button class="btn btn-secondary btn-sm" onclick="viewRecordDetail(${record.id})">
          <i class="fas fa-eye"></i> 详情
        </button>
      </div>
    </div>
  `).join('');
}

async function viewRecordDetail(id) {
  try {
    const response = await serviceRecordsApi.getById(id);
    const record = response.data;
    
    const content = document.getElementById('record-detail-content');
    content.innerHTML = `
      <div class="detail-section">
        <h4>基本信息</h4>
        <div class="detail-grid">
          <div class="detail-item">
            <span class="label">老人姓名</span>
            <span class="value">${record.elder_name || '-'}</span>
          </div>
          <div class="detail-item">
            <span class="label">服务日期</span>
            <span class="value">${formatDate(record.service_date)}</span>
          </div>
          <div class="detail-item">
            <span class="label">开始时间</span>
            <span class="value">${record.start_time || '-'}</span>
          </div>
          <div class="detail-item">
            <span class="label">结束时间</span>
            <span class="value">${record.end_time || '-'}</span>
          </div>
        </div>
      </div>
      <div class="detail-section">
        <h4>护工信息</h4>
        <div class="detail-grid">
          <div class="detail-item">
            <span class="label">护工姓名</span>
            <span class="value">${record.caregiver_name || '-'}</span>
          </div>
          <div class="detail-item">
            <span class="label">联系电话</span>
            <span class="value">${record.caregiver_phone || '-'}</span>
          </div>
        </div>
      </div>
      <div class="detail-section">
        <h4>健康状况</h4>
        <div class="detail-grid">
          ${record.blood_pressure ? `
          <div class="detail-item">
            <span class="label">血压</span>
            <span class="value">${record.blood_pressure}</span>
          </div>
          ` : ''}
          ${record.heart_rate ? `
          <div class="detail-item">
            <span class="label">心率</span>
            <span class="value">${record.heart_rate} 次/分</span>
          </div>
          ` : ''}
          ${record.temperature ? `
          <div class="detail-item">
            <span class="label">体温</span>
            <span class="value">${record.temperature}°C</span>
          </div>
          ` : ''}
          ${record.mood ? `
          <div class="detail-item">
            <span class="label">精神状态</span>
            <span class="value">${record.mood}</span>
          </div>
          ` : ''}
        </div>
        ${record.health_status ? `
        <div class="detail-item" style="margin-top: 15px;">
          <span class="label">健康状况描述</span>
          <span class="value">${record.health_status}</span>
        </div>
        ` : ''}
      </div>
      ${record.service_details ? `
      <div class="detail-section">
        <h4>服务详情</h4>
        <p style="color: #666;">${record.service_details}</p>
      </div>
      ` : ''}
      ${record.medication ? `
      <div class="detail-section">
        <h4>用药情况</h4>
        <p style="color: #666;">${record.medication}</p>
      </div>
      ` : ''}
      ${record.notes ? `
      <div class="detail-section">
        <h4>备注</h4>
        <p style="color: #666;">${record.notes}</p>
      </div>
      ` : ''}
    `;
    
    document.getElementById('record-detail-modal').classList.add('active');
  } catch (error) {
    console.error('获取服务记录详情失败:', error);
    showToast('获取服务记录详情失败', 'error');
  }
}

function loadProfile() {
  const user = getUser();
  if (!user) return;

  const roleNames = {
    'family': '家属',
    'caregiver': '护工',
    'medical': '医护人员'
  };

  document.getElementById('profile-username').value = user.username || '';
  document.getElementById('profile-role').value = roleNames[user.role] || user.role;
  document.getElementById('profile-name').value = user.name || '';
  document.getElementById('profile-phone').value = user.phone || '';
  document.getElementById('profile-email').value = user.email || '';
  document.getElementById('profile-relation').value = user.relation || '';
  document.getElementById('profile-address').value = user.address || '';
  document.getElementById('profile-emergency-contact').value = user.emergency_contact || '';
  document.getElementById('profile-emergency-phone').value = user.emergency_phone || '';
}

function initModals() {
  document.querySelectorAll('.modal-close, [data-modal]').forEach(el => {
    el.addEventListener('click', (e) => {
      e.preventDefault();
      const modalId = el.dataset.modal || el.closest('.modal').id;
      document.getElementById(modalId).classList.remove('active');
    });
  });

  document.querySelectorAll('.modal').forEach(modal => {
    modal.addEventListener('click', (e) => {
      if (e.target === modal) {
        modal.classList.remove('active');
      }
    });
  });

  const addElderBtn = document.getElementById('btn-add-elder');
  const addElderFirstBtn = document.getElementById('btn-add-elder-first');
  
  if (addElderBtn) addElderBtn.addEventListener('click', () => openElderModal());
  if (addElderFirstBtn) addElderFirstBtn.addEventListener('click', () => openElderModal());

  const createAppointmentBtn = document.getElementById('btn-create-appointment');
  if (createAppointmentBtn) {
    createAppointmentBtn.addEventListener('click', () => openAppointmentModal());
  }
}

function openElderModal(elder = null) {
  const modal = document.getElementById('elder-modal');
  const title = document.getElementById('elder-modal-title');
  const form = document.getElementById('elder-form');
  
  form.reset();
  document.getElementById('elder-id').value = '';

  if (elder) {
    title.textContent = '编辑老人';
    document.getElementById('elder-id').value = elder.id;
    document.getElementById('elder-name').value = elder.name || '';
    document.getElementById('elder-age').value = elder.age || '';
    document.getElementById('elder-gender').value = elder.gender || '';
    document.getElementById('elder-id-card').value = elder.id_card || '';
    document.getElementById('elder-health-status').value = elder.health_status || '';
    document.getElementById('elder-medical-history').value = elder.medical_history || '';
    document.getElementById('elder-dietary-restrictions').value = elder.dietary_restrictions || '';
    document.getElementById('elder-address').value = elder.address || '';
    document.getElementById('elder-phone').value = elder.phone || '';
    document.getElementById('elder-emergency-contact').value = elder.emergency_contact || '';
    document.getElementById('elder-emergency-phone').value = elder.emergency_phone || '';
    document.getElementById('elder-notes').value = elder.notes || '';
  } else {
    title.textContent = '添加老人';
  }

  modal.classList.add('active');
}

async function editElder(id) {
  try {
    const response = await eldersApi.getById(id);
    if (response.success) {
      openElderModal(response.data);
    }
  } catch (error) {
    console.error('获取老人信息失败:', error);
    showToast('获取老人信息失败', 'error');
  }
}

async function deleteElder(id) {
  if (!confirm('确定要删除这个老人的信息吗？此操作不可恢复。')) return;

  try {
    const response = await eldersApi.delete(id);
    if (response.success) {
      showToast('老人信息已删除', 'success');
      loadEldersList();
      loadDashboardStats();
    }
  } catch (error) {
    console.error('删除老人信息失败:', error);
    showToast(error.message || '删除失败', 'error');
  }
}

async function openAppointmentModal() {
  const modal = document.getElementById('appointment-modal');
  const form = document.getElementById('appointment-form');
  
  form.reset();
  
  restrictFutureDates();

  const elderSelect = document.getElementById('appointment-elder');
  elderSelect.innerHTML = '<option value="">请选择老人</option>';
  
  if (eldersData && eldersData.length > 0) {
    eldersData.forEach(elder => {
      elderSelect.innerHTML += `<option value="${elder.id}">${elder.name}${elder.age ? ` (${elder.age}岁)` : ''}</option>`;
    });
  } else {
    try {
      const response = await eldersApi.getAll();
      const elders = response.data || [];
      eldersData = elders;
      elders.forEach(elder => {
        elderSelect.innerHTML += `<option value="${elder.id}">${elder.name}${elder.age ? ` (${elder.age}岁)` : ''}</option>`;
      });
    } catch (error) {
      console.error('加载老人列表失败:', error);
    }
  }

  modal.classList.add('active');
}

function initForms() {
  const saveElderBtn = document.getElementById('btn-save-elder');
  if (saveElderBtn) {
    saveElderBtn.addEventListener('click', saveElder);
  }

  const saveAppointmentBtn = document.getElementById('btn-save-appointment');
  if (saveAppointmentBtn) {
    saveAppointmentBtn.addEventListener('click', saveAppointment);
  }

  const profileForm = document.getElementById('profile-form');
  if (profileForm) {
    profileForm.addEventListener('submit', updateProfile);
  }

  const passwordForm = document.getElementById('password-form');
  if (passwordForm) {
    passwordForm.addEventListener('submit', changePassword);
  }
}

async function saveElder() {
  const saveBtn = document.getElementById('btn-save-elder');
  
  if (isFormSubmitting(saveBtn)) {
    return;
  }

  const elderId = document.getElementById('elder-id').value;
  const nameField = document.getElementById('elder-name');
  const ageField = document.getElementById('elder-age');
  const idCardField = document.getElementById('elder-id-card');
  const phoneField = document.getElementById('elder-phone');
  const emergencyPhoneField = document.getElementById('elder-emergency-phone');

  const name = nameField.value.trim();
  const age = ageField.value;
  const idCard = idCardField.value.trim();
  const phone = phoneField.value.trim();
  const emergencyPhone = emergencyPhoneField.value.trim();

  let isValid = true;

  if (!Validators.name(name)) {
    showFieldError(nameField, '请输入有效的老人姓名（1-50个字符）');
    isValid = false;
  } else {
    clearFieldError(nameField);
  }

  if (age && !Validators.age(age)) {
    showFieldError(ageField, '年龄必须在0-150岁之间');
    isValid = false;
  } else {
    clearFieldError(ageField);
  }

  if (idCard && !Validators.idCard(idCard)) {
    showFieldError(idCardField, '请输入有效的18位身份证号');
    isValid = false;
  } else {
    clearFieldError(idCardField);
  }

  if (phone && !Validators.phone(phone)) {
    showFieldError(phoneField, '请输入有效的11位手机号');
    isValid = false;
  } else {
    clearFieldError(phoneField);
  }

  if (emergencyPhone && !Validators.phone(emergencyPhone)) {
    showFieldError(emergencyPhoneField, '请输入有效的11位紧急联系电话');
    isValid = false;
  } else {
    clearFieldError(emergencyPhoneField);
  }

  if (!isValid) {
    showToast('请检查表单中的错误', 'error');
    return;
  }

  setFormSubmitting(saveBtn, true, '保存中...');

  const elderData = {
    name: name,
    age: age ? parseInt(age) : null,
    gender: document.getElementById('elder-gender').value || null,
    id_card: idCard || null,
    health_status: document.getElementById('elder-health-status').value.trim() || null,
    medical_history: document.getElementById('elder-medical-history').value.trim() || null,
    dietary_restrictions: document.getElementById('elder-dietary-restrictions').value.trim() || null,
    address: document.getElementById('elder-address').value.trim() || null,
    phone: phone || null,
    emergency_contact: document.getElementById('elder-emergency-contact').value.trim() || null,
    emergency_phone: emergencyPhone || null,
    notes: document.getElementById('elder-notes').value.trim() || null
  };

  try {
    let response;
    if (elderId) {
      response = await eldersApi.update(parseInt(elderId), elderData);
    } else {
      response = await eldersApi.create(elderData);
    }

    if (response.success) {
      showToast(elderId ? '老人信息已更新' : '老人信息已添加', 'success');
      document.getElementById('elder-modal').classList.remove('active');
      loadEldersList();
      loadDashboardStats();
    }
  } catch (error) {
    console.error('保存老人信息失败:', error);
    showToast(error.message || '保存失败', 'error');
  } finally {
    setFormSubmitting(saveBtn, false);
  }
}

async function saveAppointment() {
  const saveBtn = document.getElementById('btn-save-appointment');
  
  if (isFormSubmitting(saveBtn)) {
    return;
  }

  const elderSelect = document.getElementById('appointment-elder');
  const serviceTypeSelect = document.getElementById('appointment-service-type');
  const dateField = document.getElementById('appointment-date');
  const timeField = document.getElementById('appointment-time');
  const durationField = document.getElementById('appointment-duration');

  const elderId = elderSelect.value;
  const serviceType = serviceTypeSelect.value;
  const serviceDate = dateField.value;
  const serviceTime = timeField.value;
  const duration = durationField.value;

  let isValid = true;

  if (!Validators.select(elderId)) {
    showFieldError(elderSelect, '请选择老人');
    isValid = false;
  } else {
    clearFieldError(elderSelect);
  }

  if (!Validators.select(serviceType)) {
    showFieldError(serviceTypeSelect, '请选择服务类型');
    isValid = false;
  } else {
    clearFieldError(serviceTypeSelect);
  }

  if (!Validators.date(serviceDate)) {
    showFieldError(dateField, '请选择有效的服务日期');
    isValid = false;
  } else if (!Validators.futureDate(serviceDate)) {
    showFieldError(dateField, '服务日期不能是过去的日期');
    isValid = false;
  } else {
    clearFieldError(dateField);
  }

  if (!Validators.time(serviceTime)) {
    showFieldError(timeField, '请选择有效的服务时间');
    isValid = false;
  } else {
    const selectedDate = new Date(serviceDate);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    selectedDate.setHours(0, 0, 0, 0);
    
    if (selectedDate.getTime() === today.getTime()) {
      const [hours, minutes] = serviceTime.split(':').map(Number);
      const now = new Date();
      const selectedTime = new Date();
      selectedTime.setHours(hours, minutes, 0, 0);
      
      if (selectedTime <= now) {
        showFieldError(timeField, '服务时间必须在当前时间之后');
        isValid = false;
      } else {
        clearFieldError(timeField);
      }
    } else {
      clearFieldError(timeField);
    }
  }

  if (duration && !Validators.number(duration, 15, 480)) {
    showFieldError(durationField, '服务时长应在15-480分钟之间');
    isValid = false;
  } else {
    clearFieldError(durationField);
  }

  if (!isValid) {
    showToast('请检查表单中的错误', 'error');
    return;
  }

  setFormSubmitting(saveBtn, true, '提交中...');

  const appointmentData = {
    elder_id: parseInt(elderId),
    service_type: serviceType,
    service_date: serviceDate,
    service_time: serviceTime,
    duration: duration ? parseInt(duration) : 60,
    notes: document.getElementById('appointment-notes').value.trim() || null
  };

  try {
    const response = await appointmentsApi.create(appointmentData);
    if (response.success) {
      showToast('预约创建成功', 'success');
      document.getElementById('appointment-modal').classList.remove('active');
      loadAppointmentsList();
      loadDashboardStats();
      loadRecentAppointments();
    }
  } catch (error) {
    console.error('创建预约失败:', error);
    showToast(error.message || '创建预约失败', 'error');
  } finally {
    setFormSubmitting(saveBtn, false);
  }
}

async function updateProfile(e) {
  e.preventDefault();

  const form = e.target;
  
  if (isFormSubmitting(form)) {
    return;
  }

  const nameField = document.getElementById('profile-name');
  const phoneField = document.getElementById('profile-phone');
  const emailField = document.getElementById('profile-email');
  const emergencyPhoneField = document.getElementById('profile-emergency-phone');

  const name = nameField.value.trim();
  const phone = phoneField.value.trim();
  const email = emailField.value.trim();
  const emergencyPhone = emergencyPhoneField.value.trim();

  let isValid = true;

  if (name && !Validators.name(name)) {
    showFieldError(nameField, '姓名格式不正确（1-50个字符）');
    isValid = false;
  } else {
    clearFieldError(nameField);
  }

  if (phone && !Validators.phone(phone)) {
    showFieldError(phoneField, '请输入有效的11位手机号');
    isValid = false;
  } else {
    clearFieldError(phoneField);
  }

  if (email && !Validators.email(email)) {
    showFieldError(emailField, '请输入有效的邮箱地址');
    isValid = false;
  } else {
    clearFieldError(emailField);
  }

  if (emergencyPhone && !Validators.phone(emergencyPhone)) {
    showFieldError(emergencyPhoneField, '请输入有效的11位紧急联系电话');
    isValid = false;
  } else {
    clearFieldError(emergencyPhoneField);
  }

  if (!isValid) {
    showToast('请检查表单中的错误', 'error');
    return;
  }

  setFormSubmitting(form, true, '保存中...');

  const profileData = {
    name: name || null,
    phone: phone || null,
    email: email || null,
    relation: document.getElementById('profile-relation').value.trim() || null,
    address: document.getElementById('profile-address').value.trim() || null,
    emergency_contact: document.getElementById('profile-emergency-contact').value.trim() || null,
    emergency_phone: emergencyPhone || null
  };

  try {
    const response = await authApi.updateProfile(profileData);
    if (response.success) {
      const user = getUser();
      const updatedUser = { ...user, ...profileData };
      setUser(updatedUser);
      
      showToast('个人信息已更新', 'success');
      updateUserInfo();
    }
  } catch (error) {
    console.error('更新个人信息失败:', error);
    showToast(error.message || '更新失败', 'error');
  } finally {
    setFormSubmitting(form, false);
  }
}

async function changePassword(e) {
  e.preventDefault();

  const form = e.target;
  
  if (isFormSubmitting(form)) {
    return;
  }

  const currentPasswordField = document.getElementById('current-password');
  const newPasswordField = document.getElementById('new-password');
  const confirmNewPasswordField = document.getElementById('confirm-new-password');

  const currentPassword = currentPasswordField.value;
  const newPassword = newPasswordField.value;
  const confirmNewPassword = confirmNewPasswordField.value;

  let isValid = true;

  if (!Validators.password(currentPassword)) {
    showFieldError(currentPasswordField, '请输入当前密码（至少6位）');
    isValid = false;
  } else {
    clearFieldError(currentPasswordField);
  }

  if (!Validators.password(newPassword)) {
    showFieldError(newPasswordField, '新密码长度至少为6位');
    isValid = false;
  } else {
    const strengthResult = Validators.passwordStrength(newPassword);
    if (strengthResult.level === 'weak') {
      showFieldError(newPasswordField, strengthResult.message);
      isValid = false;
    } else {
      clearFieldError(newPasswordField);
    }
  }

  if (newPassword !== confirmNewPassword) {
    showFieldError(confirmNewPasswordField, '两次输入的新密码不一致');
    isValid = false;
  } else {
    clearFieldError(confirmNewPasswordField);
  }

  if (currentPassword === newPassword) {
    showFieldError(newPasswordField, '新密码不能与旧密码相同');
    isValid = false;
  }

  if (!isValid) {
    showToast('请检查表单中的错误', 'error');
    return;
  }

  setFormSubmitting(form, true, '修改中...');

  try {
    const response = await authApi.changePassword(currentPassword, newPassword);
    if (response.success) {
      showToast('密码修改成功', 'success');
      document.getElementById('password-form').reset();
    }
  } catch (error) {
    console.error('修改密码失败:', error);
    showToast(error.message || '修改密码失败', 'error');
  } finally {
    setFormSubmitting(form, false);
  }
}
