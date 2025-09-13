// CivicTrack Unified JavaScript - Complete System
// Works without Firebase initially, can be upgraded later

class CivicTrackApp {
  constructor() {
    this.currentUser = null;
    this.issues = [];
    this.isFirebaseEnabled = false; // Set to true when Firebase is configured
    this.init();
  }

  init() {
    console.log('CivicTrack initializing...');
    this.setupEventListeners();
    this.checkAuthState();
    this.loadIssues();
    this.setupPageSpecificFeatures();
  }

  // Authentication Methods
  checkAuthState() {
    const userData = localStorage.getItem('currentUser');
    if (userData) {
      this.currentUser = JSON.parse(userData);
    }
    this.updateNavigation();
  }

  register(email, password, username, phone) {
    try {
      // Check if user already exists
      const existingUsers = JSON.parse(localStorage.getItem('users') || '[]');
      if (existingUsers.find(u => u.email === email)) {
        return { success: false, error: 'User already exists' };
      }

      const user = {
        id: Date.now(),
        email,
        username,
        phone,
        createdAt: new Date().toISOString()
      };

      existingUsers.push(user);
      localStorage.setItem('users', JSON.stringify(existingUsers));
      return { success: true, user };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  login(email, password) {
    try {
      const users = JSON.parse(localStorage.getItem('users') || '[]');
      const user = users.find(u => u.email === email);
      
      if (user) {
        this.currentUser = user;
        localStorage.setItem('currentUser', JSON.stringify(user));
        this.updateNavigation();
        return { success: true, user };
      } else {
        return { success: false, error: 'Invalid credentials' };
      }
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  logout() {
    this.currentUser = null;
    localStorage.removeItem('currentUser');
    this.updateNavigation();
    return { success: true };
  }

  // Issue Management
  async submitIssue(issueData) {
    try {
      const issues = JSON.parse(localStorage.getItem('issues') || '[]');
      
      // Convert file images to base64
      const photos = [];
      if (issueData.photos && issueData.photos.length > 0) {
        for (let file of issueData.photos) {
          const base64 = await this.fileToBase64(file);
          const compressed = await this.compressBase64Image(base64, 0.7);
          photos.push(compressed);
        }
      }

      const issue = {
        id: Date.now(),
        ...issueData,
        photos: photos,
        userId: this.currentUser?.id || 'anonymous',
        status: 'reported',
        createdAt: new Date().toISOString(),
        upvotes: 0
      };

      issues.unshift(issue); // Add to beginning
      localStorage.setItem('issues', JSON.stringify(issues));
      
      return { success: true, issue };
    } catch (error) {
      console.error('Error submitting issue:', error);
      return { success: false, error: error.message };
    }
  }

  loadIssues() {
    try {
      const issues = JSON.parse(localStorage.getItem('issues') || '[]');
      this.issues = issues;
      this.renderIssues();
      return issues;
    } catch (error) {
      console.error('Error loading issues:', error);
      return [];
    }
  }

  // Image Processing
  fileToBase64(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  compressBase64Image(base64, quality = 0.7) {
    return new Promise((resolve) => {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      const img = new Image();

      img.onload = () => {
        const maxWidth = 800;
        const ratio = Math.min(maxWidth / img.width, maxWidth / img.height);
        
        canvas.width = img.width * ratio;
        canvas.height = img.height * ratio;
        
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      
      img.src = base64;
    });
  }

  // UI Methods
  renderIssues() {
    const container = document.getElementById('cardContainer');
    if (!container) return;

    container.innerHTML = '';

    if (this.issues.length === 0) {
      container.innerHTML = `
        <div style="text-align: center; padding: 50px; color: #666;">
          <h3>No issues reported yet</h3>
          <p>Be the first to report an issue!</p>
          <a href="issue.html" class="btn primary">Report Issue</a>
        </div>
      `;
      return;
    }

    this.issues.forEach((issue, index) => {
      const card = this.createIssueCard(issue, index);
      container.appendChild(card);
    });
  }

  createIssueCard(issue, index) {
    const card = document.createElement('div');
    card.className = 'issue-card';
    card.setAttribute('data-ward', issue.ward || '');
    card.setAttribute('data-issue', issue.category?.toLowerCase() || '');

    const primaryImage = issue.photos && issue.photos[0] 
      ? issue.photos[0] 
      : 'https://images.unsplash.com/photo-1534237710431-e2fc698436d0?w=400&h=250&fit=crop';

    const timeAgo = this.getTimeAgo(new Date(issue.createdAt));

    card.innerHTML = `
      <div class="card-image">
        <img src="${primaryImage}" alt="${issue.category}" />
        <div class="status-badge status-${issue.status}">${this.getStatusText(issue.status)}</div>
      </div>
      <div class="card-content">
        <p><strong>Ward:</strong> ${issue.ward || 'N/A'}</p>
        <p><strong>Issue:</strong> ${issue.category}</p>
        <p><strong>Description:</strong> ${issue.description}</p>
        <p><strong>Location:</strong> ${issue.address}</p>
        <p><strong>Time:</strong> ${timeAgo}</p>
        <div class="card-actions">
          <button onclick="civicTrack.upvoteIssue('${issue.id}')" class="upvote-btn">
            👍 ${issue.upvotes || 0}
          </button>
        </div>
      </div>
    `;

    return card;
  }

  getStatusText(status) {
    const statusMap = {
      'reported': 'Reported',
      'in-progress': 'In Progress',
      'resolved': 'Resolved',
      'closed': 'Closed'
    };
    return statusMap[status] || 'Reported';
  }

  getTimeAgo(date) {
    const now = new Date();
    const diff = Math.floor((now - date) / 1000);
    
    if (diff < 60) return 'Just now';
    if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
    if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
    return `${Math.floor(diff / 86400)}d ago`;
  }

  // Navigation & UI Updates
  updateNavigation() {
    const loginBtn = document.querySelector('.nav-login-btn');
    const userInfo = document.querySelector('.nav-user-info');
    
    if (this.currentUser) {
      if (loginBtn) loginBtn.style.display = 'none';
      if (userInfo) {
        userInfo.style.display = 'flex';
        userInfo.querySelector('.username').textContent = this.currentUser.username || this.currentUser.email;
      }
    } else {
      if (loginBtn) loginBtn.style.display = 'flex';
      if (userInfo) userInfo.style.display = 'none';
    }
  }

  // Event Handlers
  setupEventListeners() {
    document.addEventListener('DOMContentLoaded', () => {
      this.setupForms();
      this.setupFilters();
      this.setupGeolocation();
      this.setupTheme();
      this.loadCurrentPageData();
    });
  }

  setupForms() {
    // Register form
    const registerBtn = document.getElementById('registerBtn');
    if (registerBtn) {
      registerBtn.onclick = (e) => {
        e.preventDefault();
        const email = document.getElementById('regEmail')?.value;
        const password = document.getElementById('regPassword')?.value;
        const username = document.querySelector('input[placeholder*="username"]')?.value;
        const phone = document.querySelector('input[type="tel"]')?.value;

        if (!email || !password) {
          alert('Please fill in email and password');
          return;
        }

        const result = this.register(email, password, username, phone);
        if (result.success) {
          alert('Registration successful!');
          window.location.href = 'login.html';
        } else {
          alert('Registration failed: ' + result.error);
        }
      };
    }

    // Login form
    const loginBtn = document.getElementById('loginBtn');
    if (loginBtn) {
      loginBtn.onclick = (e) => {
        e.preventDefault();
        const email = document.getElementById('loginEmail')?.value;
        const password = document.getElementById('loginPassword')?.value;

        if (!email || !password) {
          alert('Please fill in email and password');
          return;
        }

        const result = this.login(email, password);
        if (result.success) {
          alert('Login successful!');
          window.location.href = 'user.html';
        } else {
          alert('Login failed: ' + result.error);
        }
      };
    }

    // Issue form
    const issueForm = document.getElementById('issueForm');
    if (issueForm) {
      issueForm.onsubmit = async (e) => {
        e.preventDefault();
        
        const photos = document.getElementById('photo')?.files;
        const address = document.getElementById('address')?.value;
        const category = document.getElementById('category')?.value;
        const description = document.getElementById('description')?.value;
        const anonymous = document.getElementById('anonymous')?.checked;

        if (!category || !description) {
          alert('Please fill in all required fields');
          return;
        }

        const ward = this.extractWardFromAddress(address);

        const issueData = {
          photos: photos,
          address: address || 'Location not specified',
          ward: ward,
          category: category,
          description: description,
          anonymous: anonymous
        };

        this.showLoading('Submitting issue...');
        
        const result = await this.submitIssue(issueData);
        
        this.hideLoading();
        
        if (result.success) {
          // Store last issue for lastpage.html
          localStorage.setItem('lastSubmittedIssue', JSON.stringify(result.issue));
          alert('Issue submitted successfully!');
          window.location.href = 'lastpage.html';
        } else {
          alert('Failed to submit issue: ' + result.error);
        }
      };
    }
  }

  setupFilters() {
    // Apply filters function
    window.applyFilters = () => {
      const wardFilter = document.getElementById('wardFilter')?.value || '';
      const issueFilter = document.getElementById('issueFilter')?.value || '';
      const locationSearch = document.getElementById('locationSearch')?.value.toLowerCase() || '';

      const cards = document.querySelectorAll('.issue-card');
      let visibleCount = 0;

      cards.forEach(card => {
        const cardWard = card.getAttribute('data-ward');
        const cardIssue = card.getAttribute('data-issue');
        const cardText = card.textContent.toLowerCase();

        let showCard = true;

        if (wardFilter && cardWard !== wardFilter) showCard = false;
        if (issueFilter && !cardIssue.includes(issueFilter)) showCard = false;
        if (locationSearch && !cardText.includes(locationSearch)) showCard = false;

        card.style.display = showCard ? 'block' : 'none';
        if (showCard) visibleCount++;
      });

      // Show no results message
      this.toggleNoResultsMessage(visibleCount === 0);
    };

    // Clear filters
    window.clearFilters = () => {
      document.getElementById('wardFilter').value = '';
      document.getElementById('issueFilter').value = '';
      document.getElementById('locationSearch').value = '';
      
      document.querySelectorAll('.issue-card').forEach(card => {
        card.style.display = 'block';
      });
      
      this.toggleNoResultsMessage(false);
    };
  }

  setupGeolocation() {
    const addressInput = document.getElementById('address');
    if (!addressInput) return;

    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        async (position) => {
          const { latitude, longitude } = position.coords;
          
          try {
            const response = await fetch(
              `https://nominatim.openstreetmap.org/reverse?lat=${latitude}&lon=${longitude}&format=json`
            );
            const data = await response.json();
            addressInput.value = data.display_name || `${latitude}, ${longitude}`;
          } catch (error) {
            addressInput.value = `${latitude.toFixed(6)}, ${longitude.toFixed(6)}`;
          }
        },
        (error) => {
          console.warn('GPS access denied:', error);
          addressInput.placeholder = 'Please enter address manually';
        }
      );
    }
  }

  setupTheme() {
    const themeToggle = document.getElementById('themeToggle');
    if (themeToggle) {
      themeToggle.onclick = () => {
        document.body.classList.toggle('dark-mode');
        const isDark = document.body.classList.contains('dark-mode');
        themeToggle.textContent = isDark ? '☀️' : '🌙';
        localStorage.setItem('theme', isDark ? 'dark' : 'light');
      };

      // Load saved theme
      if (localStorage.getItem('theme') === 'dark') {
        document.body.classList.add('dark-mode');
        themeToggle.textContent = '☀️';
      }
    }
  }

  loadCurrentPageData() {
    const currentPage = window.location.pathname.split('/').pop() || 'index.html';
    
    switch (currentPage) {
      case 'lastpage.html':
        this.loadLastSubmittedIssue();
        break;
      case 'user.html':
        this.loadUserDashboard();
        break;
      default:
        // Load issues for index page
        if (document.getElementById('cardContainer')) {
          this.renderIssues();
        }
    }
  }

  loadLastSubmittedIssue() {
    const lastIssue = localStorage.getItem('lastSubmittedIssue');
    if (lastIssue) {
      const issue = JSON.parse(lastIssue);
      const container = document.getElementById('problemDetails');
      if (container) {
        container.innerHTML = `
          <p><strong>Category:</strong> ${issue.category}</p>
          <p><strong>Address:</strong> ${issue.address}</p>
          <p><strong>Description:</strong> ${issue.description}</p>
          <p><strong>Anonymous:</strong> ${issue.anonymous ? 'Yes' : 'No'}</p>
          <p><strong>Time:</strong> ${new Date(issue.createdAt).toLocaleString()}</p>
          <div class="photos">
            ${issue.photos.map(photo => `<img src="${photo}" alt="Issue photo" style="max-width: 150px; margin: 5px; border-radius: 8px;" />`).join('')}
          </div>
        `;
      }
    }
  }

  loadUserDashboard() {
    if (!this.currentUser) {
      window.location.href = 'login.html';
      return;
    }

    // Load user's issues
    const userIssues = this.issues.filter(issue => 
      issue.userId === this.currentUser.id || 
      (issue.userId === 'anonymous' && !issue.anonymous)
    );

    const container = document.getElementById('issueContainer');
    if (container) {
      container.innerHTML = '';
      
      if (userIssues.length === 0) {
        container.innerHTML = `
          <div style="text-align: center; padding: 50px;">
            <h3>No issues reported yet</h3>
            <a href="issue.html" class="btn primary">Report Your First Issue</a>
          </div>
        `;
      } else {
        userIssues.forEach(issue => {
          const card = this.createIssueCard(issue, 0);
          container.appendChild(card);
        });
      }
    }
  }

  // Utility Methods
  extractWardFromAddress(address) {
    if (!address) return Math.floor(Math.random() * 12) + 1;
    
    const wardMatch = address.match(/ward\s*(\d+)/i);
    if (wardMatch) return parseInt(wardMatch[1]);
    
    // Simple hash-based ward assignment
    let hash = 0;
    for (let i = 0; i < address.length; i++) {
      hash = ((hash << 5) - hash) + address.charCodeAt(i);
      hash = hash & hash;
    }
    return Math.abs(hash % 12) + 1;
  }

  toggleNoResultsMessage(show) {
    let noResultsDiv = document.getElementById('no-results');
    
    if (show && !noResultsDiv) {
      noResultsDiv = document.createElement('div');
      noResultsDiv.id = 'no-results';
      noResultsDiv.innerHTML = `
        <div style="text-align: center; padding: 50px; color: #666;">
          <h3>No issues match your filters</h3>
          <button onclick="clearFilters()" class="btn primary">Clear Filters</button>
        </div>
      `;
      document.getElementById('cardContainer')?.appendChild(noResultsDiv);
    } else if (!show && noResultsDiv) {
      noResultsDiv.remove();
    }
  }

  showLoading(message = 'Loading...') {
    let loader = document.getElementById('custom-loader');
    if (!loader) {
      loader = document.createElement('div');
      loader.id = 'custom-loader';
      loader.innerHTML = `
        <div style="position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0,0,0,0.7); z-index: 10000; display: flex; align-items: center; justify-content: center; color: white;">
          <div style="text-align: center;">
            <div class="spinner" style="width: 40px; height: 40px; border: 4px solid rgba(255,255,255,0.3); border-top: 4px solid white; border-radius: 50%; animation: spin 1s linear infinite; margin: 0 auto 20px;"></div>
            <div>${message}</div>
          </div>
        </div>
      `;
      document.body.appendChild(loader);
    }
  }

  hideLoading() {
    const loader = document.getElementById('custom-loader');
    if (loader) loader.remove();
  }

  // FAQ functionality
  setupPageSpecificFeatures() {
    // FAQ Toggle
    window.toggleFAQ = (button) => {
      const answer = button.nextElementSibling;
      const isActive = button.classList.contains('active');
      
      // Close all FAQs
      document.querySelectorAll('.faq-question').forEach(q => {
        q.classList.remove('active');
        q.nextElementSibling.classList.remove('active');
      });
      
      // Toggle current FAQ
      if (!isActive) {
        button.classList.add('active');
        answer.classList.add('active');
      }
    };

    // Loading screen hide
    setTimeout(() => {
      const loading = document.getElementById('loading');
      if (loading) loading.classList.add('hide');
    }, 1000);
  }

  // User actions
  upvoteIssue(issueId) {
    const issues = JSON.parse(localStorage.getItem('issues') || '[]');
    const issueIndex = issues.findIndex(i => i.id == issueId);
    
    if (issueIndex > -1) {
      issues[issueIndex].upvotes = (issues[issueIndex].upvotes || 0) + 1;
      localStorage.setItem('issues', JSON.stringify(issues));
      this.issues = issues;
      this.renderIssues();
    }
  }

  // Logout function for navbar
  handleLogout() {
    if (confirm('Are you sure you want to logout?')) {
      this.logout();
      window.location.href = 'index.html';
    }
  }
}

// Initialize app
const civicTrack = new CivicTrackApp();
window.civicTrack = civicTrack;

// CSS animations
const style = document.createElement('style');
style.textContent = `
  @keyframes spin {
    0% { transform: rotate(0deg); }
    100% { transform: rotate(360deg); }
  }
  
  .status-badge {
    position: absolute;
    top: 10px;
    right: 10px;
    padding: 5px 10px;
    border-radius: 15px;
    font-size: 12px;
    font-weight: bold;
    color: white;
  }
  
  .status-reported { background: #f44336; }
  .status-in-progress { background: #ff9800; }
  .status-resolved { background: #4caf50; }
  
  .card-image {
    position: relative;
    overflow: hidden;
  }
  
  .upvote-btn {
    background: #2196f3;
    color: white;
    border: none;
    padding: 5px 15px;
    border-radius: 20px;
    cursor: pointer;
    margin-top: 10px;
  }
  
  .upvote-btn:hover {
    background: #1976d2;
  }
`;
document.head.appendChild(style);