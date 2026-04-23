let appointmentsData = [];
let recordsData = [];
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
      loadPendingAppointments();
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
  loadPendingAppointments();
}

async function loadDashboardStats() {
  try {
    const [appointmentsResponse, recordsResponse] = await Promise.all([
      appointmentsApi.getAll(),
      serviceRecordsApi.getAll()
    ]);

    const appointments = appointmentsResponse.data || [];
    const records = recordsResponse.data || [];

    const completedCount = appointments.filter(a => a.status === 'completed').length;
    const pendingCount = appointments.filter(a => a.status === 'pending').length;

    document.getElementById('stat-total-appointments').textContent = appointments.length;
    document.getElementById('stat-completed-appointments').textContent = completedCount;
    document.getElementById('stat-pending-appointments').textContent = pendingCount;
    document.getElementById('stat-records-count').textContent = records.length;
  } catch (error) {
    console.error('加载统计数据失败:', error);
  }
}

async function loadPendingAppointments() {
  try {
    const response = await appointmentsApi.getAll();
    const appointments = response.data || [];
    
    const pendingAppointments = appointments.filter(a => 
      a.status === 'pending' || a.status === 'confirmed' || a.status === 'in_progress'
    );
    
    renderPendingAppointments(pendingAppointments);
  } catch (error) {
    console.error('加载待处理预约失败:', error);
  }
}

function renderPendingAppointments(appointments) {
  const container = document.getElementById('pending-appointments-list');
  
  if (!appointments || appointments.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <i class="fas fa-calendar"></i>
        <p>暂无待处理预约</p>
      </div>
    `;
    return;
  }

  container.innerHTML = appointments.map(apt => `
    <div class="list-group-item">
      <div class="item-info">
        <div class="item-title">
          <i class="fas fa-user-circle" style="color: #667eea; margin-right: 8px;"></i>
          ${apt.elder_name || '未命名老人'} - ${getServiceTypeText(apt.service_type)}
        </div>
        <div class="item-meta">
          <span><i class="fas fa-calendar"></i> ${formatDate(apt.service_date)}</span>
          <span><i class="fas fa-clock"></i> ${apt.service_time}</span>
          <span><i class="fas fa-user-friends"></i> ${apt.family_name || '-'}</span>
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
        <p>暂无预约订单</p>
      </div>
    `;
    return;
  }

  container.innerHTML = filteredAppointments.map(apt => `
    <div class="list-group-item">
      <div class="item-info">
        <div class="item-title">
          <i class="fas fa-user-circle" style="color: #667eea; margin-right: 8px;"></i>
          ${apt.elder_name || '未命名老人'} - ${getServiceTypeText(apt.service_type)}
        </div>
        <div class="item-meta">
          <span><i class="fas fa-calendar"></i> ${formatDate(apt.service_date)}</span>
          <span><i class="fas fa-clock"></i> ${apt.service_time}</span>
          <span><i class="fas fa-user-friends"></i> ${apt.family_name || '-'}</span>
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

async function viewAppointmentDetail(id) {
  try {
    const response = await appointmentsApi.getById(id);
    const apt = response.data;
    
    const content = document.getElementById('appointment-detail-content');
    const actionButtons = document.getElementById('appointment-action-buttons');
    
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
      <div class="detail-section">
        <h4>家属信息</h4>
        <div class="detail-grid">
          <div class="detail-item">
            <span class="label">家属姓名</span>
            <span class="value">${apt.family_name || '-'}</span>
          </div>
          <div class="detail-item">
            <span class="label">联系电话</span>
            <span class="value">${apt.family_phone || '-'}</span>
          </div>
        </div>
      </div>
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

    let buttonsHtml = `
      <button class="btn btn-secondary" data-modal="appointment-detail-modal">关闭</button>
    `;

    if (apt.status === 'pending') {
      buttonsHtml = `
        <button class="btn btn-secondary" data-modal="appointment-detail-modal">取消</button>
        <button class="btn btn-danger" onclick="cancelAppointment(${apt.id})">
          <i class="fas fa-times"></i> 拒绝
        </button>
        <button class="btn btn-success" onclick="confirmAppointment(${apt.id})">
          <i class="fas fa-check"></i> 确认接单
        </button>
      `;
    } else if (apt.status === 'confirmed') {
      buttonsHtml = `
        <button class="btn btn-secondary" data-modal="appointment-detail-modal">取消</button>
        <button class="btn btn-danger" onclick="cancelAppointment(${apt.id})">
          <i class="fas fa-times"></i> 取消
        </button>
        <button class="btn btn-success" onclick="startService(${apt.id})">
          <i class="fas fa-play"></i> 开始服务
        </button>
      `;
    } else if (apt.status === 'in_progress') {
      buttonsHtml = `
        <button class="btn btn-secondary" data-modal="appointment-detail-modal">关闭</button>
        <button class="btn btn-warning" onclick="openServiceRecordModal(${apt.id}, ${apt.elder_id})">
          <i class="fas fa-file-medical"></i> 记录服务
        </button>
        <button class="btn btn-success" onclick="completeService(${apt.id})">
          <i class="fas fa-check"></i> 完成服务
        </button>
      `;
    }

    actionButtons.innerHTML = buttonsHtml;
    document.getElementById('appointment-detail-modal').classList.add('active');
  } catch (error) {
    console.error('获取预约详情失败:', error);
    showToast('获取预约详情失败', 'error');
  }
}

async function confirmAppointment(id) {
  try {
    const response = await appointmentsApi.confirm(id);
    if (response.success) {
      showToast('接单成功', 'success');
      document.getElementById('appointment-detail-modal').classList.remove('active');
      loadAllData();
      loadAppointmentsList();
    }
  } catch (error) {
    console.error('确认预约失败:', error);
    showToast(error.message || '确认预约失败', 'error');
  }
}

async function startService(id) {
  try {
    const response = await appointmentsApi.start(id);
    if (response.success) {
      showToast('服务已开始', 'success');
      document.getElementById('appointment-detail-modal').classList.remove('active');
      loadAllData();
      loadAppointmentsList();
    }
  } catch (error) {
    console.error('开始服务失败:', error);
    showToast(error.message || '开始服务失败', 'error');
  }
}

async function completeService(id) {
  if (!confirm('确定要标记服务为已完成吗？')) return;

  try {
    const response = await appointmentsApi.complete(id);
    if (response.success) {
      showToast('服务已完成', 'success');
      document.getElementById('appointment-detail-modal').classList.remove('active');
      loadAllData();
      loadAppointmentsList();
    }
  } catch (error) {
    console.error('完成服务失败:', error);
    showToast(error.message || '完成服务失败', 'error');
  }
}

async function cancelAppointment(id) {
  if (!confirm('确定要取消这个预约吗？')) return;

  try {
    const response = await appointmentsApi.cancel(id);
    if (response.success) {
      showToast('预约已取消', 'success');
      document.getElementById('appointment-detail-modal').classList.remove('active');
      loadAllData();
      loadAppointmentsList();
    }
  } catch (error) {
    console.error('取消预约失败:', error);
    showToast(error.message || '取消预约失败', 'error');
  }
}

function openServiceRecordModal(appointmentId, elderId) {
  const modal = document.getElementById('service-record-modal');
  const form = document.getElementById('service-record-form');
  const title = document.getElementById('service-record-modal-title');
  
  form.reset();
  document.getElementById('record-id').value = '';
  document.getElementById('record-appointment-id').value = appointmentId;
  document.getElementById('record-elder-id').value = elderId;
  
  const today = new Date().toISOString().split('T')[0];
  document.getElementById('record-service-date').value = today;
  
  title.textContent = '添加服务记录';
  document.getElementById('appointment-detail-modal').classList.remove('active');
  modal.classList.add('active');
}

async function loadServiceRecords() {
  try {
    const response = await serviceRecordsApi.getAll();
    recordsData = response.data || [];
    renderServiceRecords();
  } catch (error) {
    console.error('加载服务记录失败:', error);
    showToast('加载服务记录失败', 'error');
  }
}

function renderServiceRecords() {
  const container = document.getElementById('service-records-list');
  
  if (!recordsData || recordsData.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <i class="fas fa-file-medical-alt"></i>
        <p>暂无服务记录</p>
      </div>
    `;
    return;
  }

  container.innerHTML = recordsData.map(record => `
    <div class="list-group-item">
      <div class="item-info">
        <div class="item-title">
          <i class="fas fa-file-medical" style="color: #667eea; margin-right: 8px;"></i>
          ${record.elder_name || '未命名老人'}
        </div>
        <div class="item-meta">
          <span><i class="fas fa-calendar"></i> ${formatDate(record.service_date)}</span>
          ${record.start_time ? `<span><i class="fas fa-clock"></i> ${record.start_time}</span>` : ''}
          ${record.health_status ? `<span><i class="fas fa-heartbeat"></i> ${record.health_status.substring(0, 20)}${record.health_status.length > 20 ? '...' : ''}</span>` : ''}
        </div>
      </div>
      <div class="item-actions">
        <button class="btn btn-secondary btn-sm" onclick="viewRecordDetail(${record.id})">
          <i class="fas fa-eye"></i> 详情
        </button>
        <button class="btn btn-primary btn-sm" onclick="editServiceRecord(${record.id})">
          <i class="fas fa-edit"></i> 编辑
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

async function editServiceRecord(id) {
  try {
    const response = await serviceRecordsApi.getById(id);
    const record = response.data;
    
    const modal = document.getElementById('service-record-modal');
    const title = document.getElementById('service-record-modal-title');
    
    title.textContent = '编辑服务记录';
    document.getElementById('record-id').value = record.id;
    document.getElementById('record-appointment-id').value = record.appointment_id || '';
    document.getElementById('record-elder-id').value = record.elder_id;
    
    document.getElementById('record-service-date').value = record.service_date || '';
    document.getElementById('record-start-time').value = record.start_time || '';
    document.getElementById('record-end-time').value = record.end_time || '';
    document.getElementById('record-blood-pressure').value = record.blood_pressure || '';
    document.getElementById('record-heart-rate').value = record.heart_rate || '';
    document.getElementById('record-temperature').value = record.temperature || '';
    document.getElementById('record-mood').value = record.mood || '';
    document.getElementById('record-health-status').value = record.health_status || '';
    document.getElementById('record-medication').value = record.medication || '';
    document.getElementById('record-service-details').value = record.service_details || '';
    document.getElementById('record-notes').value = record.notes || '';
    
    modal.classList.add('active');
  } catch (error) {
    console.error('获取服务记录失败:', error);
    showToast('获取服务记录失败', 'error');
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
  document.getElementById('profile-certification').value = user.certification || '';
  document.getElementById('profile-experience').value = user.experience || '';
  document.getElementById('profile-skills').value = user.skills || '';
  document.getElementById('profile-bio').value = user.bio || '';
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
}

function initForms() {
  const saveRecordBtn = document.getElementById('btn-save-service-record');
  if (saveRecordBtn) {
    saveRecordBtn.addEventListener('click', saveServiceRecord);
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

async function saveServiceRecord() {
  const saveBtn = document.getElementById('btn-save-service-record');
  
  if (isFormSubmitting(saveBtn)) {
    return;
  }

  const recordId = document.getElementById('record-id').value;
  const appointmentId = document.getElementById('record-appointment-id').value;
  const elderId = document.getElementById('record-elder-id').value;
  
  const serviceDateField = document.getElementById('record-service-date');
  const startTimeField = document.getElementById('record-start-time');
  const endTimeField = document.getElementById('record-end-time');
  const bloodPressureField = document.getElementById('record-blood-pressure');
  const heartRateField = document.getElementById('record-heart-rate');
  const temperatureField = document.getElementById('record-temperature');
  const serviceDetailsField = document.getElementById('record-service-details');

  const serviceDate = serviceDateField.value;
  const startTime = startTimeField.value;
  const endTime = endTimeField.value;
  const bloodPressure = bloodPressureField.value.trim();
  const heartRate = heartRateField.value;
  const temperature = temperatureField.value;
  const serviceDetails = serviceDetailsField.value.trim();

  let isValid = true;

  if (!Validators.date(serviceDate)) {
    showFieldError(serviceDateField, '请选择有效的服务日期');
    isValid = false;
  } else {
    clearFieldError(serviceDateField);
  }

  if (startTime && !Validators.time(startTime)) {
    showFieldError(startTimeField, '请输入有效的开始时间');
    isValid = false;
  } else {
    clearFieldError(startTimeField);
  }

  if (endTime && !Validators.time(endTime)) {
    showFieldError(endTimeField, '请输入有效的结束时间');
    isValid = false;
  } else {
    clearFieldError(endTimeField);
  }

  if (startTime && endTime) {
    const [startH, startM] = startTime.split(':').map(Number);
    const [endH, endM] = endTime.split(':').map(Number);
    if (startH > endH || (startH === endH && startM >= endM)) {
      showFieldError(endTimeField, '结束时间必须晚于开始时间');
      isValid = false;
    }
  }

  if (heartRate && !Validators.number(heartRate, 30, 220)) {
    showFieldError(heartRateField, '心率应在30-220次/分之间');
    isValid = false;
  } else {
    clearFieldError(heartRateField);
  }

  if (temperature && !Validators.number(temperature, 35, 42)) {
    showFieldError(temperatureField, '体温应在35-42°C之间');
    isValid = false;
  } else {
    clearFieldError(temperatureField);
  }

  if (!Validators.text(serviceDetails, 1, 5000)) {
    showFieldError(serviceDetailsField, '请输入服务详情（1-5000个字符）');
    isValid = false;
  } else {
    clearFieldError(serviceDetailsField);
  }

  if (!isValid) {
    showToast('请检查表单中的错误', 'error');
    return;
  }

  setFormSubmitting(saveBtn, true, '保存中...');

  const recordData = {
    appointment_id: appointmentId ? parseInt(appointmentId) : null,
    elder_id: parseInt(elderId),
    service_date: serviceDate,
    start_time: startTime || null,
    end_time: endTime || null,
    blood_pressure: bloodPressure || null,
    heart_rate: heartRate ? parseInt(heartRate) : null,
    temperature: temperature ? parseFloat(temperature) : null,
    mood: document.getElementById('record-mood').value || null,
    health_status: document.getElementById('record-health-status').value.trim() || null,
    medication: document.getElementById('record-medication').value.trim() || null,
    service_details: serviceDetails,
    notes: document.getElementById('record-notes').value.trim() || null
  };

  try {
    let response;
    if (recordId) {
      response = await serviceRecordsApi.update(parseInt(recordId), recordData);
    } else {
      response = await serviceRecordsApi.create(recordData);
    }

    if (response.success) {
      showToast(recordId ? '服务记录已更新' : '服务记录已添加', 'success');
      document.getElementById('service-record-modal').classList.remove('active');
      loadServiceRecords();
      loadDashboardStats();
    }
  } catch (error) {
    console.error('保存服务记录失败:', error);
    showToast(error.message || '保存失败', 'error');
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
  const experienceField = document.getElementById('profile-experience');

  const name = nameField.value.trim();
  const phone = phoneField.value.trim();
  const email = emailField.value.trim();
  const experience = experienceField.value;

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

  if (experience && !Validators.number(experience, 0, 100)) {
    showFieldError(experienceField, '工作年限应在0-100年之间');
    isValid = false;  } else {
    clearFieldError(experienceField);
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
    certification: document.getElementById('profile-certification').value.trim() || null,
    experience: experience ? parseInt(experience) : null,
    skills: document.getElementById('profile-skills').value.trim() || null,
    bio: document.getElementById('profile-bio').value.trim() || null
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
