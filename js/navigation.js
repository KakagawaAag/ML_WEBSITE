const current = location.pathname.split('/').pop() || 'dashboard.html';
const navItems = [
  ['dashboard.html','Overview'],
  ['user-management.html','User Management'],
  ['model-performance.html','Model Performance'],
  ['detect.html','Detect']
];
const sidebar = document.getElementById('sidebar');
if (sidebar) sidebar.innerHTML = `<div class="brand">Vision System</div><div class="nav-label">Workspace</div><nav class="nav">${navItems.map(([url,label])=>`<a href="${url}" class="${current===url?'active':''}">${label}</a>`).join('')}</nav>`;
