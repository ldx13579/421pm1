let eldersData = [];
let appointmentsData = [];
let currentAppointmentStatus = 'all';

document.addEventListener('DOMContentLoaded', () => {
  initDashboard();
  initTabs();
  initModals();
  loadAllData();
  initForms();
  initHealthModule();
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
    case 'health':
      loadHealthElderSelect();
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
    loadHealthElderSelect();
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

let currentHealthElderId = null;
let bpChart = null;
let bgChart = null;

function initHealthModule() {
  const elderSelect = document.getElementById('health-elder-select');
  if (!elderSelect) return;

  elderSelect.addEventListener('change', function() {
    currentHealthElderId = this.value ? parseInt(this.value) : null;
    if (currentHealthElderId) {
      document.getElementById('health-content').style.display = 'block';
      loadHealthData();
    } else {
      document.getElementById('health-content').style.display = 'none';
    }
  });

  document.querySelectorAll('.tab-btn[data-health-tab]').forEach(btn => {
    btn.addEventListener('click', function() {
      document.querySelectorAll('.tab-btn[data-health-tab]').forEach(b => b.classList.remove('active'));
      this.classList.add('active');
      
      const tab = this.dataset.healthTab;
      document.querySelectorAll('.health-tab-content').forEach(tc => tc.style.display = 'none');
      document.getElementById(`health-tab-${tab}`).style.display = 'block';
      
      if (currentHealthElderId) {
        switch (tab) {
          case 'vital-signs':
            loadVitalSignsOverview();
            loadVitalSignsList();
            break;
          case 'medication':
            loadTodayMedication();
            loadMedicationList();
            break;
          case 'sharing':
            loadSharingList();
            break;
        }
      }
    });
  });

  const addVitalSignBtn = document.getElementById('btn-add-vital-sign');
  if (addVitalSignBtn) {
    addVitalSignBtn.addEventListener('click', openVitalSignModal);
  }

  const saveVitalSignBtn = document.getElementById('btn-save-vital-sign');
  if (saveVitalSignBtn) {
    saveVitalSignBtn.addEventListener('click', saveVitalSign);
  }

  const addMedicationBtn = document.getElementById('btn-add-medication');
  if (addMedicationBtn) {
    addMedicationBtn.addEventListener('click', openMedicationModal);
  }

  const saveMedicationBtn = document.getElementById('btn-save-medication');
  if (saveMedicationBtn) {
    saveMedicationBtn.addEventListener('click', saveMedication);
  }

  const createSharingBtn = document.getElementById('btn-create-sharing');
  if (createSharingBtn) {
    createSharingBtn.addEventListener('click', openSharingModal);
  }

  const saveSharingBtn = document.getElementById('btn-save-sharing');
  if (saveSharingBtn) {
    saveSharingBtn.addEventListener('click', saveSharing);
  }

  const addTimeBtn = document.getElementById('btn-add-time');
  if (addTimeBtn) {
    addTimeBtn.addEventListener('click', addMedicationTime);
  }

  document.addEventListener('click', function(e) {
    if (e.target.classList.contains('remove-time-btn')) {
      const container = document.getElementById('medication-times-container');
      if (container.children.length > 1) {
        e.target.closest('.form-row').remove();
      }
    }
  });

  const scopeAllCheckbox = document.getElementById('scope-all');
  if (scopeAllCheckbox) {
    scopeAllCheckbox.addEventListener('change', function() {
      document.querySelectorAll('.sharing-scope:not(#scope-all)').forEach(cb => {
        cb.checked = this.checked;
        cb.disabled = this.checked;
      });
    });
  }

  const permanentCheckbox = document.getElementById('sharing-permanent');
  if (permanentCheckbox) {
    permanentCheckbox.addEventListener('change', function() {
      const endDateInput = document.getElementById('sharing-end-date');
      if (endDateInput) {
        endDateInput.disabled = this.checked;
        if (this.checked) {
          endDateInput.value = '';
        }
      }
    });
  }
}

function loadHealthElderSelect() {
  const elderSelect = document.getElementById('health-elder-select');
  if (!elderSelect || !eldersData || eldersData.length === 0) return;

  const currentValue = elderSelect.value;
  elderSelect.innerHTML = '<option value="">请选择老人</option>';
  
  eldersData.forEach(elder => {
    elderSelect.innerHTML += `
      <option value="${elder.id}">${elder.name}${elder.age ? ` (${elder.age}岁)` : ''}</option>
    `;
  });

  if (currentValue && eldersData.find(e => e.id === parseInt(currentValue))) {
    elderSelect.value = currentValue;
  }
}

function loadHealthData() {
  if (!currentHealthElderId) return;

  loadVitalSignsOverview();
  loadVitalSignsList();
  loadTodayMedication();
  loadMedicationList();
  loadSharingList();
}

async function loadVitalSignsOverview() {
  if (!currentHealthElderId) return;

  try {
    const response = await vitalSignsApi.getOverview(currentHealthElderId);
    const data = response.data;

    const overviewContainer = document.getElementById('vital-signs-overview');
    if (overviewContainer && data) {
      let bpDisplay = '--/--';
      if (data.blood_pressure) {
        bpDisplay = `${data.blood_pressure.systolic_pressure || '-'}/${data.blood_pressure.diastolic_pressure || '-'}`;
      }

      let glucoseDisplay = '--';
      if (data.blood_glucose) {
        glucoseDisplay = data.blood_glucose.blood_glucose;
      }

      let hrDisplay = '--';
      if (data.heart_rate) {
        hrDisplay = data.heart_rate.heart_rate;
      }

      let tempDisplay = '--';
      if (data.temperature) {
        tempDisplay = data.temperature.temperature;
      }

      overviewContainer.innerHTML = `
        <div class="stat-card primary">
          <div class="stat-icon"><i class="fas fa-heart"></i></div>
          <div class="stat-value">${bpDisplay}</div>
          <div class="stat-label">血压 (mmHg)</div>
        </div>
        <div class="stat-card success">
          <div class="stat-icon"><i class="fas fa-tint"></i></div>
          <div class="stat-value">${glucoseDisplay}</div>
          <div class="stat-label">血糖 (mmol/L)</div>
        </div>
        <div class="stat-card warning">
          <div class="stat-icon"><i class="fas fa-pulse"></i></div>
          <div class="stat-value">${hrDisplay}</div>
          <div class="stat-label">心率 (次/分)</div>
        </div>
        <div class="stat-card info">
          <div class="stat-icon"><i class="fas fa-thermometer-half"></i></div>
          <div class="stat-value">${tempDisplay}</div>
          <div class="stat-label">体温 (°C)</div>
        </div>
      `;
    }

    if (data.bp_trend && data.bp_trend.length > 0) {
      renderBpChart(data.bp_trend);
    }

    if (data.bg_trend && data.bg_trend.length > 0) {
      renderBgChart(data.bg_trend);
    }
  } catch (error) {
    console.error('加载体征数据概览失败:', error);
  }
}

function renderBpChart(data) {
  const ctx = document.getElementById('bp-chart');
  if (!ctx) return;

  if (bpChart) {
    bpChart.destroy();
  }

  bpChart = new Chart(ctx, {
    type: 'line',
    data: {
      labels: data.map(d => d.measurement_date),
      datasets: [
        {
          label: '收缩压 (mmHg)',
          data: data.map(d => d.systolic_pressure),
          borderColor: '#667eea',
          backgroundColor: 'rgba(102, 126, 234, 0.1)',
          fill: true,
          tension: 0.4
        },
        {
          label: '舒张压 (mmHg)',
          data: data.map(d => d.diastolic_pressure),
          borderColor: '#764ba2',
          backgroundColor: 'rgba(118, 75, 162, 0.1)',
          fill: true,
          tension: 0.4
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        title: {
          display: true,
          text: '血压趋势'
        }
      },
      scales: {
        y: {
          beginAtZero: false,
          min: 40
        }
      }
    }
  });
}

function renderBgChart(data) {
  const ctx = document.getElementById('bg-chart');
  if (!ctx) return;

  if (bgChart) {
    bgChart.destroy();
  }

  bgChart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: data.map(d => `${d.measurement_date} ${d.measurement_time}`),
      datasets: [{
        label: '血糖 (mmol/L)',
        data: data.map(d => d.blood_glucose),
        backgroundColor: data.map(d => {
          if (d.glucose_measurement_type === 'fasting') {
            return 'rgba(16, 185, 129, 0.8)';
          } else if (d.glucose_measurement_type === 'postprandial') {
            return 'rgba(245, 158, 11, 0.8)';
          }
          return 'rgba(102, 126, 234, 0.8)';
        }),
        borderColor: data.map(d => {
          if (d.glucose_measurement_type === 'fasting') {
            return '#10b981';
          } else if (d.glucose_measurement_type === 'postprandial') {
            return '#f59e0b';
          }
          return '#667eea';
        }),
        borderWidth: 1
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        title: {
          display: true,
          text: '血糖记录'
        },
        legend: {
          labels: {
            generateLabels: function(chart) {
              return [
                { text: '空腹血糖', fillStyle: 'rgba(16, 185, 129, 0.8)', strokeStyle: '#10b981' },
                { text: '餐后血糖', fillStyle: 'rgba(245, 158, 11, 0.8)', strokeStyle: '#f59e0b' },
                { text: '随机血糖', fillStyle: 'rgba(102, 126, 234, 0.8)', strokeStyle: '#667eea' }
              ];
            }
          }
        }
      }
    }
  });
}

async function loadVitalSignsList() {
  if (!currentHealthElderId) return;

  try {
    const response = await vitalSignsApi.getAll({ elder_id: currentHealthElderId, limit: 20 });
    const items = response.data.items || [];
    
    const container = document.getElementById('vital-signs-list');
    if (!container) return;

    if (items.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <i class="fas fa-clipboard-list"></i>
          <p>暂无体征数据记录</p>
        </div>
      `;
      return;
    }

    container.innerHTML = items.map(item => {
      let values = [];
      if (item.systolic_pressure || item.diastolic_pressure) {
        values.push(`血压: ${item.systolic_pressure || '-'}/${item.diastolic_pressure || '-'}`);
      }
      if (item.blood_glucose) {
        values.push(`血糖: ${item.blood_glucose}`);
      }
      if (item.heart_rate) {
        values.push(`心率: ${item.heart_rate}`);
      }
      if (item.temperature) {
        values.push(`体温: ${item.temperature}°C`);
      }
      if (item.weight) {
        values.push(`体重: ${item.weight}kg`);
      }

      return `
        <div class="list-group-item">
          <div class="item-info">
            <div class="item-title">
              <i class="fas fa-chart-line" style="color: #667eea; margin-right: 8px;"></i>
              ${item.measurement_date} ${item.measurement_time}
            </div>
            <div class="item-meta">
              ${values.map(v => `<span>${v}</span>`).join('')}
              ${item.device_type ? `<span><i class="fas fa-microchip"></i> ${getDeviceTypeText(item.device_type)}</span>` : ''}
            </div>
          </div>
          <div class="item-actions">
            <button class="btn btn-secondary btn-sm" onclick="editVitalSign(${item.id})">
              <i class="fas fa-edit"></i>
            </button>
            <button class="btn btn-danger btn-sm" onclick="deleteVitalSign(${item.id})">
              <i class="fas fa-trash"></i>
            </button>
          </div>
        </div>
      `;
    }).join('');
  } catch (error) {
    console.error('加载体征数据列表失败:', error);
  }
}

function getDeviceTypeText(type) {
  const types = {
    'manual': '手动录入',
    'blood_pressure_monitor': '智能血压计',
    'blood_glucose_meter': '智能血糖仪',
    'smartwatch': '智能手表',
    'thermometer': '电子体温计',
    'scale': '智能体重秤'
  };
  return types[type] || type;
}

function openVitalSignModal() {
  document.getElementById('vital-sign-id').value = '';
  document.getElementById('vital-sign-modal-title').textContent = '添加体征数据';
  document.getElementById('vital-sign-form').reset();
  
  const today = new Date().toISOString().split('T')[0];
  const now = new Date();
  const time = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  
  document.getElementById('vital-sign-date').value = today;
  document.getElementById('vital-sign-time').value = time;
  
  document.getElementById('vital-sign-modal').classList.add('active');
}

async function editVitalSign(id) {
  try {
    const response = await vitalSignsApi.getById(id);
    const item = response.data;
    
    document.getElementById('vital-sign-id').value = item.id;
    document.getElementById('vital-sign-modal-title').textContent = '编辑体征数据';
    document.getElementById('vital-sign-date').value = item.measurement_date;
    document.getElementById('vital-sign-time').value = item.measurement_time;
    document.getElementById('vital-sign-systolic').value = item.systolic_pressure || '';
    document.getElementById('vital-sign-diastolic').value = item.diastolic_pressure || '';
    document.getElementById('vital-sign-heart-rate').value = item.heart_rate || '';
    document.getElementById('vital-sign-glucose').value = item.blood_glucose || '';
    document.getElementById('vital-sign-glucose-type').value = item.glucose_measurement_type || '';
    document.getElementById('vital-sign-temperature').value = item.temperature || '';
    document.getElementById('vital-sign-oxygen').value = item.oxygen_saturation || '';
    document.getElementById('vital-sign-weight').value = item.weight || '';
    document.getElementById('vital-sign-height').value = item.height || '';
    document.getElementById('vital-sign-device').value = item.device_type || 'manual';
    document.getElementById('vital-sign-notes').value = item.notes || '';
    
    document.getElementById('vital-sign-modal').classList.add('active');
  } catch (error) {
    console.error('获取体征数据失败:', error);
    showToast('获取体征数据失败', 'error');
  }
}

async function saveVitalSign() {
  const id = document.getElementById('vital-sign-id').value;
  const date = document.getElementById('vital-sign-date').value;
  const time = document.getElementById('vital-sign-time').value;

  if (!date || !time) {
    showToast('请填写测量日期和时间', 'error');
    return;
  }

  const data = {
    elder_id: currentHealthElderId,
    measurement_date: date,
    measurement_time: time
  };

  const systolic = document.getElementById('vital-sign-systolic').value;
  const diastolic = document.getElementById('vital-sign-diastolic').value;
  if (systolic) data.systolic_pressure = parseInt(systolic);
  if (diastolic) data.diastolic_pressure = parseInt(diastolic);

  const heartRate = document.getElementById('vital-sign-heart-rate').value;
  if (heartRate) data.heart_rate = parseInt(heartRate);

  const glucose = document.getElementById('vital-sign-glucose').value;
  if (glucose) {
    data.blood_glucose = parseFloat(glucose);
    data.glucose_measurement_type = document.getElementById('vital-sign-glucose-type').value;
  }

  const temperature = document.getElementById('vital-sign-temperature').value;
  if (temperature) data.temperature = parseFloat(temperature);

  const oxygen = document.getElementById('vital-sign-oxygen').value;
  if (oxygen) data.oxygen_saturation = parseInt(oxygen);

  const weight = document.getElementById('vital-sign-weight').value;
  if (weight) data.weight = parseFloat(weight);

  const height = document.getElementById('vital-sign-height').value;
  if (height) data.height = parseFloat(height);

  data.device_type = document.getElementById('vital-sign-device').value;
  data.notes = document.getElementById('vital-sign-notes').value.trim();

  try {
    if (id) {
      await vitalSignsApi.update(parseInt(id), data);
      showToast('体征数据已更新', 'success');
    } else {
      await vitalSignsApi.create(data);
      showToast('体征数据已添加', 'success');
    }

    document.getElementById('vital-sign-modal').classList.remove('active');
    loadVitalSignsOverview();
    loadVitalSignsList();
  } catch (error) {
    console.error('保存体征数据失败:', error);
    showToast(error.message || '保存失败', 'error');
  }
}

async function deleteVitalSign(id) {
  if (!confirm('确定要删除这条体征数据吗？')) return;

  try {
    await vitalSignsApi.delete(id);
    showToast('体征数据已删除', 'success');
    loadVitalSignsOverview();
    loadVitalSignsList();
  } catch (error) {
    console.error('删除体征数据失败:', error);
    showToast('删除失败', 'error');
  }
}

async function loadTodayMedication() {
  if (!currentHealthElderId) return;

  try {
    const response = await medicationApi.getTodaySchedule(currentHealthElderId);
    const data = response.data;

    const stats = data.stats || {};
    document.getElementById('today-total').textContent = stats.total || 0;
    document.getElementById('today-taken').textContent = stats.taken || 0;
    document.getElementById('today-pending').textContent = stats.pending || 0;
    document.getElementById('today-missed').textContent = stats.missed || 0;

    const schedule = data.schedule || [];
    const container = document.getElementById('today-medication-list');

    if (!container) return;

    if (schedule.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <i class="fas fa-pills"></i>
          <p>今日暂无用药计划</p>
        </div>
      `;
      return;
    }

    container.innerHTML = schedule.map(item => `
      <div class="list-group-item" id="medication-item-${item.reminder_id}-${item.scheduled_date}-${item.scheduled_time.replace(':', '-')}">
        <div class="item-info">
          <div class="item-title">
            <i class="fas fa-pills" style="color: ${getMedicationStatusColor(item.status)}; margin-right: 8px;"></i>
            ${item.medication_name} - ${item.dosage}
          </div>
          <div class="item-meta">
            <span><i class="fas fa-clock"></i> ${item.scheduled_time}</span>
            ${item.administration_type ? `<span><i class="fas fa-utensils"></i> ${getAdministrationTypeText(item.administration_type)}</span>` : ''}
            <span class="badge ${getMedicationStatusBadge(item.status)}">${getMedicationStatusText(item.status)}</span>
          </div>
        </div>
        <div class="item-actions">
          ${item.status === 'pending' ? `
            <button 
              class="btn btn-success btn-sm medication-confirm-btn" 
              id="confirm-btn-${item.reminder_id}-${item.scheduled_date}-${item.scheduled_time.replace(':', '-')}"
              data-reminder-id="${item.reminder_id}"
              data-date="${item.scheduled_date}"
              data-time="${item.scheduled_time}"
              data-medication="${item.medication_name}"
              data-dosage="${item.dosage}"
              onclick="handleConfirmMedication(this)"
            >
              <i class="fas fa-check"></i> 确认服药
            </button>
          ` : ''}
        </div>
      </div>
    `).join('');
  } catch (error) {
    console.error('加载今日用药计划失败:', error);
  }
}

function getMedicationStatusColor(status) {
  const colors = {
    'pending': '#f59e0b',
    'taken': '#10b981',
    'missed': '#ef4444',
    'skipped': '#6b7280'
  };
  return colors[status] || '#667eea';
}

function getMedicationStatusBadge(status) {
  const badges = {
    'pending': 'warning',
    'taken': 'success',
    'missed': 'danger',
    'skipped': 'secondary'
  };
  return badges[status] || 'primary';
}

function getMedicationStatusText(status) {
  const texts = {
    'pending': '待确认',
    'taken': '已服药',
    'missed': '漏服',
    'skipped': '跳过'
  };
  return texts[status] || status;
}

function getAdministrationTypeText(type) {
  const types = {
    'before_meal': '饭前服用',
    'after_meal': '饭后服用',
    'before_bed': '睡前服用',
    'anytime': '随时服用',
    'empty_stomach': '空腹服用'
  };
  return types[type] || type;
}

async function handleConfirmMedication(button) {
  const reminderId = parseInt(button.dataset.reminderId);
  const date = button.dataset.date;
  const time = button.dataset.time;
  const medicationName = button.dataset.medication;
  const dosage = button.dataset.dosage;
  
  const today = new Date().toISOString().split('T')[0];
  
  if (date > today) {
    showToast('不能确认未来日期的服药', 'warning');
    return;
  }
  
  const checkData = {
    reminder_id: reminderId,
    scheduled_date: date,
    scheduled_time: time
  };
  
  const canExecute = OperationGuard.canExecute('medication:confirm', checkData);
  if (!canExecute.allowed) {
    let message = canExecute.message;
    if (canExecute.reason === 'cooldown') {
      const remainingSec = Math.ceil(canExecute.remainingMs / 1000);
      message = `操作冷却中，请等待 ${remainingSec} 秒后再试`;
    } else if (canExecute.reason === 'locked') {
      message = '操作正在执行中，请稍候';
    }
    showToast(message, 'warning');
    return;
  }
  
  if (button.dataset.confirming === 'true') {
    return;
  }
  
  button.dataset.confirming = 'true';
  
  const originalHtml = button.innerHTML;
  button.innerHTML = '<i class="fas fa-spinner fa-spin"></i> 请稍候...';
  button.disabled = true;
  
  try {
    const confirmed = await showConfirmDialog(
      '确认服药',
      `您确定要标记 "${medicationName} ${dosage}" 为已服用吗？<br><small>时间: ${date} ${time}</small>`,
      '确认服用',
      '取消'
    );
    
    if (!confirmed) {
      button.innerHTML = originalHtml;
      button.disabled = false;
      button.dataset.confirming = 'false';
      return;
    }
    
    await medicationApi.confirmMedication({
      reminder_id: reminderId,
      elder_id: currentHealthElderId,
      scheduled_date: date,
      scheduled_time: time,
      status: 'taken',
      confirmation_method: 'button'
    });
    
    const itemKey = `${reminderId}-${date}-${time.replace(':', '-')}`;
    const itemElement = document.getElementById(`medication-item-${itemKey}`);
    if (itemElement) {
      itemElement.querySelector('.item-actions').innerHTML = '';
      const badgeElement = itemElement.querySelector('.badge');
      if (badgeElement) {
        badgeElement.className = 'badge success';
        badgeElement.textContent = '已服药';
      }
      const iconElement = itemElement.querySelector('.fa-pills');
      if (iconElement) {
        iconElement.style.color = '#10b981';
      }
    }
    
    showToast('已确认服药', 'success');
    
    setTimeout(() => {
      loadTodayMedication();
    }, 500);
    
  } catch (error) {
    console.error('确认服药失败:', error);
    
    let errorMessage = '确认失败';
    let errorType = 'error';
    let shouldRestoreButton = true;
    
    if (error.reason) {
      switch (error.reason) {
        case 'locked':
          errorMessage = '操作正在执行中，请稍候';
          errorType = 'warning';
          break;
        case 'cooldown':
          const remainingSec = Math.ceil(error.remainingMs / 1000);
          errorMessage = `操作冷却中，请等待 ${remainingSec} 秒后再试`;
          errorType = 'warning';
          break;
        case 'too_frequent':
        case 'hourly_limit':
          errorMessage = error.message;
          errorType = 'warning';
          break;
        default:
          errorMessage = error.message;
      }
    }
    else if (error.response) {
      const errorData = error.response;
      
      if (errorData.error_code === 'ALREADY_CONFIRMED') {
        errorMessage = errorData.message || '该服药记录已确认';
        errorType = 'warning';
        shouldRestoreButton = false;
        
        const itemKey = `${reminderId}-${date}-${time.replace(':', '-')}`;
        const itemElement = document.getElementById(`medication-item-${itemKey}`);
        if (itemElement) {
          itemElement.querySelector('.item-actions').innerHTML = '';
        }
      } else if (errorData.error_code === 'FUTURE_DATE_NOT_ALLOWED') {
        errorMessage = '不能确认未来日期的服药';
        errorType = 'warning';
      } else if (errorData.error_code === 'OPERATION_IN_PROGRESS') {
        errorMessage = '操作正在进行中，请稍后再试';
        errorType = 'warning';
      } else if (errorData.message) {
        errorMessage = errorData.message;
      }
    }
    else if (error.message) {
      errorMessage = error.message;
    }
    
    showToast(errorMessage, errorType);
    
    if (shouldRestoreButton) {
      button.innerHTML = originalHtml;
      button.disabled = false;
      button.dataset.confirming = 'false';
    } else {
      button.innerHTML = originalHtml;
      button.disabled = true;
      button.dataset.confirming = 'false';
    }
  }
}

function showConfirmDialog(title, message, confirmText, cancelText) {
  return new Promise((resolve) => {
    const modalId = 'confirm-dialog-' + Date.now();
    
    const modalHtml = `
      <div class="modal fade show" id="${modalId}" tabindex="-1" style="display: block; background: rgba(0,0,0,0.5);">
        <div class="modal-dialog modal-dialog-centered">
          <div class="modal-content">
            <div class="modal-header">
              <h5 class="modal-title">
                <i class="fas fa-question-circle" style="color: #f59e0b; margin-right: 8px;"></i>
                ${title}
              </h5>
            </div>
            <div class="modal-body">
              <p>${message}</p>
            </div>
            <div class="modal-footer" style="justify-content: flex-end;">
              <button type="button" class="btn btn-secondary" id="${modalId}-cancel">
                ${cancelText}
              </button>
              <button type="button" class="btn btn-primary" id="${modalId}-confirm">
                ${confirmText}
              </button>
            </div>
          </div>
        </div>
      </div>
    `;
    
    const tempDiv = document.createElement('div');
    tempDiv.innerHTML = modalHtml;
    document.body.appendChild(tempDiv.firstElementChild);
    
    const modal = document.getElementById(modalId);
    const confirmBtn = document.getElementById(`${modalId}-confirm`);
    const cancelBtn = document.getElementById(`${modalId}-cancel`);
    
    const closeModal = (result) => {
      modal.remove();
      resolve(result);
    };
    
    confirmBtn.addEventListener('click', () => closeModal(true));
    cancelBtn.addEventListener('click', () => closeModal(false));
    
    modal.addEventListener('click', (e) => {
      if (e.target === modal) {
        closeModal(false);
      }
    });
  });
}

async function confirmMedication(reminderId, date, time) {
  console.warn('confirmMedication 函数已废弃，请使用 handleConfirmMedication');
}

async function loadMedicationList() {
  if (!currentHealthElderId) return;

  try {
    const response = await medicationApi.getAll({ elder_id: currentHealthElderId });
    const items = response.data.items || [];

    const container = document.getElementById('medication-list');
    if (!container) return;

    if (items.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <i class="fas fa-pills"></i>
          <p>暂无用药提醒</p>
        </div>
      `;
      return;
    }

    container.innerHTML = items.map(item => `
      <div class="list-group-item">
        <div class="item-info">
          <div class="item-title">
            <i class="fas fa-pills" style="color: #667eea; margin-right: 8px;"></i>
            ${item.medication_name}
            ${item.is_active ? '' : '<span class="badge secondary">已停用</span>'}
          </div>
          <div class="item-meta">
            <span><i class="fas fa-capsules"></i> ${item.dosage}</span>
            <span><i class="fas fa-clock"></i> ${getFrequencyText(item.frequency)}</span>
            ${item.administration_time && item.administration_time.length > 0 ? 
              `<span><i class="fas fa-calendar-times"></i> ${item.administration_time.join(', ')}</span>` : ''
            }
          </div>
        </div>
        <div class="item-actions">
          <button class="btn btn-secondary btn-sm" onclick="editMedication(${item.id})">
            <i class="fas fa-edit"></i>
          </button>
          <button class="btn btn-danger btn-sm" onclick="deleteMedication(${item.id})">
            <i class="fas fa-trash"></i>
          </button>
        </div>
      </div>
    `).join('');
  } catch (error) {
    console.error('加载用药提醒列表失败:', error);
  }
}

function getFrequencyText(frequency) {
  const texts = {
    'once_daily': '每日一次',
    'twice_daily': '每日两次',
    'three_times_daily': '每日三次',
    'four_times_daily': '每日四次',
    'before_bed': '睡前一次',
    'as_needed': '按需服用'
  };
  return texts[frequency] || frequency;
}

function openMedicationModal() {
  document.getElementById('medication-id').value = '';
  document.getElementById('medication-modal-title').textContent = '添加用药提醒';
  document.getElementById('medication-form').reset();
  
  const today = new Date().toISOString().split('T')[0];
  document.getElementById('medication-start-date').value = today;
  
  const container = document.getElementById('medication-times-container');
  container.innerHTML = `
    <div class="form-row" style="margin-bottom: 10px;">
      <input type="time" class="medication-time-input" style="flex: 1; margin-right: 10px;">
      <button type="button" class="btn btn-danger btn-sm remove-time-btn" style="padding: 5px 10px;">
        <i class="fas fa-minus"></i>
      </button>
    </div>
  `;
  
  document.querySelectorAll('.sharing-scope:not(#scope-all)').forEach(cb => {
    cb.checked = false;
    cb.disabled = false;
  });
  const scopeAll = document.getElementById('scope-all');
  if (scopeAll) scopeAll.checked = false;
  
  document.getElementById('medication-modal').classList.add('active');
}

function addMedicationTime() {
  const container = document.getElementById('medication-times-container');
  const newRow = document.createElement('div');
  newRow.className = 'form-row';
  newRow.style.marginBottom = '10px';
  newRow.innerHTML = `
    <input type="time" class="medication-time-input" style="flex: 1; margin-right: 10px;">
    <button type="button" class="btn btn-danger btn-sm remove-time-btn" style="padding: 5px 10px;">
      <i class="fas fa-minus"></i>
    </button>
  `;
  container.appendChild(newRow);
}

async function editMedication(id) {
  try {
    const response = await medicationApi.getById(id);
    const item = response.data;
    
    document.getElementById('medication-id').value = item.id;
    document.getElementById('medication-modal-title').textContent = '编辑用药提醒';
    document.getElementById('medication-name').value = item.medication_name || '';
    document.getElementById('medication-generic').value = item.generic_name || '';
    document.getElementById('medication-dosage').value = item.dosage || '';
    document.getElementById('medication-frequency').value = item.frequency || '';
    document.getElementById('medication-admin-type').value = item.administration_type || '';
    document.getElementById('medication-start-date').value = item.duration_start || '';
    document.getElementById('medication-end-date').value = item.duration_end || '';
    document.getElementById('medication-quantity').value = item.quantity || '';
    document.getElementById('medication-refill').value = item.refill_threshold || '';
    document.getElementById('medication-physician').value = item.physician_name || '';
    document.getElementById('medication-indication').value = item.indication || '';
    document.getElementById('medication-side-effects').value = item.side_effects || '';
    
    const container = document.getElementById('medication-times-container');
    container.innerHTML = '';
    
    if (item.administration_time && item.administration_time.length > 0) {
      item.administration_time.forEach(time => {
        const newRow = document.createElement('div');
        newRow.className = 'form-row';
        newRow.style.marginBottom = '10px';
        newRow.innerHTML = `
          <input type="time" class="medication-time-input" style="flex: 1; margin-right: 10px;" value="${time}">
          <button type="button" class="btn btn-danger btn-sm remove-time-btn" style="padding: 5px 10px;">
            <i class="fas fa-minus"></i>
          </button>
        `;
        container.appendChild(newRow);
      });
    }
    
    document.getElementById('medication-modal').classList.add('active');
  } catch (error) {
    console.error('获取用药提醒失败:', error);
    showToast('获取用药提醒失败', 'error');
  }
}

async function saveMedication() {
  const id = document.getElementById('medication-id').value;
  const name = document.getElementById('medication-name').value.trim();
  const dosage = document.getElementById('medication-dosage').value.trim();
  const frequency = document.getElementById('medication-frequency').value;

  if (!name || !frequency) {
    showToast('请填写药品名称和用药频率', 'error');
    return;
  }

  const timeInputs = document.querySelectorAll('.medication-time-input');
  const times = [];
  timeInputs.forEach(input => {
    if (input.value) {
      times.push(input.value);
    }
  });

  if (times.length === 0) {
    showToast('请至少添加一个用药时间', 'error');
    return;
  }

  const data = {
    elder_id: currentHealthElderId,
    medication_name: name,
    generic_name: document.getElementById('medication-generic').value.trim(),
    dosage: dosage,
    frequency: frequency,
    administration_time: times,
    administration_type: document.getElementById('medication-admin-type').value,
    duration_start: document.getElementById('medication-start-date').value,
    duration_end: document.getElementById('medication-end-date').value,
    quantity: document.getElementById('medication-quantity').value ? parseInt(document.getElementById('medication-quantity').value) : null,
    refill_threshold: document.getElementById('medication-refill').value ? parseInt(document.getElementById('medication-refill').value) : null,
    physician_name: document.getElementById('medication-physician').value.trim(),
    indication: document.getElementById('medication-indication').value.trim(),
    side_effects: document.getElementById('medication-side-effects').value.trim()
  };

  try {
    if (id) {
      await medicationApi.update(parseInt(id), data);
      showToast('用药提醒已更新', 'success');
    } else {
      await medicationApi.create(data);
      showToast('用药提醒已添加', 'success');
    }

    document.getElementById('medication-modal').classList.remove('active');
    loadTodayMedication();
    loadMedicationList();
  } catch (error) {
    console.error('保存用药提醒失败:', error);
    showToast(error.message || '保存失败', 'error');
  }
}

async function deleteMedication(id) {
  if (!confirm('确定要删除这条用药提醒吗？')) return;

  try {
    await medicationApi.delete(id);
    showToast('用药提醒已删除', 'success');
    loadTodayMedication();
    loadMedicationList();
  } catch (error) {
    console.error('删除用药提醒失败:', error);
    showToast('删除失败', 'error');
  }
}

async function loadSharingList() {
  if (!currentHealthElderId) return;

  try {
    const response = await healthSharingApi.getAll({ elder_id: currentHealthElderId });
    const items = response.data.items || [];

    const container = document.getElementById('sharing-list');
    if (!container) return;

    if (items.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <i class="fas fa-share-alt"></i>
          <p>暂无健康档案授权</p>
        </div>
      `;
      return;
    }

    container.innerHTML = items.map(item => `
      <div class="list-group-item">
        <div class="item-info">
          <div class="item-title">
            <i class="fas fa-share-alt" style="color: #667eea; margin-right: 8px;"></i>
            ${item.recipient_name}
            <span class="badge ${item.is_active ? 'success' : 'secondary'}">
              ${item.is_active ? '有效' : '已撤销'}
            </span>
          </div>
          <div class="item-meta">
            <span><i class="fas fa-building"></i> ${getShareTypeText(item.share_type)}</span>
            <span><i class="fas fa-calendar"></i> ${item.start_date}${item.end_date ? ' 至 ' + item.end_date : (item.is_permanent ? ' (永久)' : '')}</span>
            ${item.share_code ? `<span><i class="fas fa-qrcode"></i> 分享码: ${item.share_code}</span>` : ''}
            ${item.view_count !== undefined ? `<span><i class="fas fa-eye"></i> 已查看 ${item.view_count} 次</span>` : ''}
          </div>
        </div>
        <div class="item-actions">
          <button class="btn btn-secondary btn-sm" onclick="viewSharingDetail(${item.id})">
            <i class="fas fa-eye"></i> 详情
          </button>
          ${item.is_active ? `
            <button class="btn btn-warning btn-sm" onclick="revokeSharing(${item.id})">
              <i class="fas fa-ban"></i> 撤销
            </button>
          ` : ''}
        </div>
      </div>
    `).join('');
  } catch (error) {
    console.error('加载授权列表失败:', error);
  }
}

function getShareTypeText(type) {
  const texts = {
    'hospital': '社区医院',
    'doctor': '家庭医生',
    'institution': '养老机构'
  };
  return texts[type] || type;
}

function openSharingModal() {
  document.getElementById('sharing-id').value = '';
  document.getElementById('sharing-modal-title').textContent = '创建健康档案授权';
  document.getElementById('sharing-form').reset();
  
  const today = new Date().toISOString().split('T')[0];
  document.getElementById('sharing-start-date').value = today;
  
  document.getElementById('sharing-end-date').disabled = false;
  const permanentCheckbox = document.getElementById('sharing-permanent');
  if (permanentCheckbox) permanentCheckbox.checked = false;
  
  document.querySelectorAll('.sharing-scope:not(#scope-all)').forEach(cb => {
    cb.checked = false;
    cb.disabled = false;
  });
  const scopeAll = document.getElementById('scope-all');
  if (scopeAll) scopeAll.checked = false;
  
  document.getElementById('sharing-modal').classList.add('active');
}

async function viewSharingDetail(id) {
  try {
    const response = await healthSharingApi.getById(id);
    const item = response.data;
    
    const content = document.getElementById('sharing-detail-content');
    content.innerHTML = `
      <div class="form-group">
        <label>授权类型</label>
        <p style="margin: 5px 0;">${getShareTypeText(item.share_type)}</p>
      </div>
      <div class="form-group">
        <label>接收方</label>
        <p style="margin: 5px 0;">${item.recipient_name}</p>
      </div>
      ${item.recipient_contact ? `
        <div class="form-group">
          <label>联系方式</label>
          <p style="margin: 5px 0;">${item.recipient_contact}</p>
        </div>
      ` : ''}
      <div class="form-group">
        <label>授权有效期</label>
        <p style="margin: 5px 0;">${item.start_date}${item.end_date ? ' 至 ' + item.end_date : (item.is_permanent ? ' (永久有效)' : '')}</p>
      </div>
      <div class="form-group">
        <label>访问范围</label>
        <p style="margin: 5px 0;">${item.access_scope ? item.access_scope.map(s => getAccessScopeText(s)).join(', ') : ''}</p>
      </div>
      ${item.share_code ? `
        <div class="form-group">
          <label>分享码</label>
          <p style="margin: 5px 0; font-size: 24px; font-weight: bold; font-family: monospace; color: #667eea; letter-spacing: 4px;">
            ${item.share_code}
          </p>
        </div>
      ` : ''}
      <div class="form-group">
        <label>状态</label>
        <p style="margin: 5px 0;">
          <span class="badge ${item.is_active ? 'success' : 'secondary'}">
            ${item.is_active ? '有效' : '已撤销'}
          </span>
        </p>
      </div>
      ${item.view_count !== undefined ? `
        <div class="form-group">
          <label>查看次数</label>
          <p style="margin: 5px 0;">${item.view_count} 次</p>
        </div>
      ` : ''}
    `;
    
    document.getElementById('sharing-detail-modal').classList.add('active');
  } catch (error) {
    console.error('获取授权详情失败:', error);
    showToast('获取授权详情失败', 'error');
  }
}

function getAccessScopeText(scope) {
  const texts = {
    'vital_signs': '体征数据',
    'medication': '用药记录',
    'medical_history': '病史信息',
    'service_records': '服务记录',
    'all': '全部档案'
  };
  return texts[scope] || scope;
}

async function saveSharing() {
  const type = document.getElementById('sharing-type').value;
  const recipient = document.getElementById('sharing-recipient').value.trim();
  const startDate = document.getElementById('sharing-start-date').value;
  const isPermanent = document.getElementById('sharing-permanent').checked;
  const endDate = isPermanent ? null : document.getElementById('sharing-end-date').value;

  if (!type || !recipient || !startDate) {
    showToast('请填写授权类型、接收方和开始日期', 'error');
    return;
  }

  const scopeAll = document.getElementById('scope-all').checked;
  let accessScope = [];
  
  if (scopeAll) {
    accessScope = ['all'];
  } else {
    document.querySelectorAll('.sharing-scope:not(#scope-all):checked').forEach(cb => {
      accessScope.push(cb.value);
    });
    
    if (accessScope.length === 0) {
      showToast('请至少选择一个访问范围', 'error');
      return;
    }
  }

  const data = {
    elder_id: currentHealthElderId,
    share_type: type,
    recipient_name: recipient,
    recipient_id: document.getElementById('sharing-recipient-id').value.trim(),
    recipient_contact: document.getElementById('sharing-contact').value.trim(),
    share_purpose: document.getElementById('sharing-purpose').value.trim(),
    access_scope: accessScope,
    start_date: startDate,
    end_date: endDate,
    is_permanent: isPermanent ? 1 : 0
  };

  try {
    const response = await healthSharingApi.create(data);
    showToast(`授权已创建，分享码: ${response.data.share_code}`, 'success');
    document.getElementById('sharing-modal').classList.remove('active');
    loadSharingList();
  } catch (error) {
    console.error('创建授权失败:', error);
    showToast(error.message || '创建失败', 'error');
  }
}

async function revokeSharing(id) {
  if (!confirm('确定要撤销这个授权吗？撤销后将无法恢复。')) return;

  try {
    await healthSharingApi.revoke(id);
    showToast('授权已撤销', 'success');
    loadSharingList();
  } catch (error) {
    console.error('撤销授权失败:', error);
    showToast('撤销失败', 'error');
  }
}
