// ===== Weather App - Modern JavaScript =====
class WeatherApp {
  constructor() {
    this.API_KEY = 'YOUR_API_KEY'; // Replace with actual API key
    this.API_BASE = 'https://api.openweathermap.org/data/2.5';
    this.state = {
      currentWeather: null,
      forecast: null,
      favorites: [],
      searchHistory: [],
      theme: 'light',
      loading: false,
      error: null
    };
    
    this.init();
  }

  // ===== Initialization =====
  init() {
    this.loadFromStorage();
    this.bindEvents();
    this.applyTheme();
    this.renderQuickAccess();
    
    // Check for geolocation on load
    if ('geolocation' in navigator) {
      this.getCurrentLocationWeather();
    }
  }

  // ===== Event Binding =====
  bindEvents() {
    // Search form
    document.getElementById('search-form').addEventListener('submit', (e) => {
      e.preventDefault();
      this.handleSearch();
    });

    // Theme toggle
    document.getElementById('theme-toggle').addEventListener('click', () => {
      this.toggleTheme();
    });

    // Location button
    document.getElementById('location-btn').addEventListener('click', () => {
      this.getCurrentLocationWeather();
    });

    // Retry button
    document.getElementById('retry-btn').addEventListener('click', () => {
      this.handleSearch();
    });

    // Add to favorites
    document.getElementById('add-favorite').addEventListener('click', () => {
      this.toggleFavorite();
    });
  }

  // ===== API Methods =====
  async fetchWeather(city) {
    try {
      this.setLoading(true);
      this.clearError();

      // Fetch current weather and forecast in parallel
      const [currentWeather, forecast] = await Promise.all([
        this.fetchCurrentWeather(city),
        this.fetchForecast(city)
      ]);

      this.state.currentWeather = currentWeather;
      this.state.forecast = forecast;
      
      this.addToSearchHistory(city);
      this.renderWeather();
      
    } catch (error) {
      this.handleError(error);
    } finally {
      this.setLoading(false);
    }
  }

  async fetchCurrentWeather(city) {
    const url = `${this.API_BASE}/weather?q=${city}&appid=${this.API_KEY}&units=metric`;
    const response = await this.fetchWithRetry(url);
    return response;
  }

  async fetchForecast(city) {
    const url = `${this.API_BASE}/forecast?q=${city}&appid=${this.API_KEY}&units=metric`;
    const response = await this.fetchWithRetry(url);
    return response;
  }

  async fetchWithRetry(url, options = {}) {
    const maxRetries = 3;
    let retries = 0;

    while (retries < maxRetries) {
      try {
        const response = await fetch(url, options);
        
        if (!response.ok) {
          if (response.status === 404) {
            throw new Error('City not found. Please check the spelling.');
          } else if (response.status === 401) {
            throw new Error('Invalid API key. Please check your configuration.');
          } else if (response.status === 429) {
            throw new Error('Too many requests. Please try again later.');
          } else {
            throw new Error(`HTTP error! status: ${response.status}`);
          }
        }
        
        return await response.json();
      } catch (error) {
        retries++;
        
        if (retries === maxRetries) {
          throw error;
        }
        
        // Exponential backoff
        await new Promise(resolve => setTimeout(resolve, Math.pow(2, retries) * 1000));
      }
    }
  }

  async getCurrentLocationWeather() {
    if (!('geolocation' in navigator)) {
      this.handleError(new Error('Geolocation is not supported by your browser'));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        try {
          this.setLoading(true);
          const { latitude, longitude } = position.coords;
          const url = `${this.API_BASE}/weather?lat=${latitude}&lon=${longitude}&appid=${this.API_KEY}&units=metric`;
          
          const weatherData = await this.fetchWithRetry(url);
          const forecastData = await this.fetchForecast(weatherData.name);
          
          this.state.currentWeather = weatherData;
          this.state.forecast = forecastData;
          
          this.addToSearchHistory(weatherData.name);
          this.renderWeather();
          
        } catch (error) {
          this.handleError(error);
        } finally {
          this.setLoading(false);
        }
      },
      (error) => {
        this.handleError(new Error('Unable to get your location. Please search manually.'));
      }
    );
  }

  // ===== State Management =====
  setLoading(loading) {
    this.state.loading = loading;
    const loadingEl = document.getElementById('loading');
    if (loading) {
      loadingEl.classList.remove('hidden');
    } else {
      loadingEl.classList.add('hidden');
    }
  }

  setError(error) {
    this.state.error = error;
    const errorEl = document.getElementById('error-message');
    const errorText = document.getElementById('error-text');
    
    errorText.textContent = error.message;
    errorEl.classList.remove('hidden');
  }

  clearError() {
    this.state.error = null;
    document.getElementById('error-message').classList.add('hidden');
  }

  handleError(error) {
    console.error('Weather App Error:', error);
    this.setError(error);
  }

  // ===== Event Handlers =====
  async handleSearch() {
    const input = document.getElementById('city-input');
    const city = input.value.trim();
    
    if (!city) return;
    
    await this.fetchWeather(city);
    input.value = '';
  }

  handleQuickAccessClick(city) {
    document.getElementById('city-input').value = city;
    this.handleSearch();
  }

  // ===== Rendering Methods =====
  renderWeather() {
    if (!this.state.currentWeather) return;
    
    this.renderCurrentWeather();
    this.renderForecast();
    this.updateFavoriteButton();
    this.saveToStorage();
  }

  renderCurrentWeather() {
    const weather = this.state.currentWeather;
    const currentWeatherEl = document.getElementById('current-weather');
    
    document.getElementById('city-name').textContent = weather.name;
    document.getElementById('country-name').textContent = weather.sys.country;
    document.getElementById('temp').textContent = Math.round(weather.main.temp);
    document.getElementById('weather-desc').textContent = 
      weather.weather[0].description.charAt(0).toUpperCase() + 
      weather.weather[0].description.slice(1);
    document.getElementById('feels-like').textContent = 
      `Feels like ${Math.round(weather.main.feels_like)}°C`;
    document.getElementById('humidity').textContent = weather.main.humidity;
    document.getElementById('wind-speed').textContent = weather.wind.speed;
    document.getElementById('pressure').textContent = weather.main.pressure;
    document.getElementById('visibility').textContent = 
      Math.round(weather.visibility / 1000);
    
    // Set weather icon
    const iconCode = weather.weather[0].icon;
    document.getElementById('weather-icon').src = 
      `https://openweathermap.org/img/wn/${iconCode}@2x.png`;
    
    currentWeatherEl.classList.remove('hidden');
  }

  renderForecast() {
    if (!this.state.forecast) return;
    
    const forecastEl = document.getElementById('forecast');
    const forecastCardsEl = document.getElementById('forecast-cards');
    
    // Process forecast data - get one item per day
    const dailyForecasts = this.processForecastData();
    
    forecastCardsEl.innerHTML = dailyForecasts.map(day => `
      <div class="forecast-card">
        <div class="forecast-date">${this.formatDate(day.date)}</div>
        <img 
          src="https://openweathermap.org/img/wn/${day.icon}@2x.png" 
          alt="${day.description}"
          class="forecast-icon"
        >
        <div class="forecast-temp">${Math.round(day.temp)}°C</div>
        <div class="forecast-desc">${day.description}</div>
      </div>
    `).join('');
    
    forecastEl.classList.remove('hidden');
  }

  processForecastData() {
    const forecasts = this.state.forecast.list;
    const dailyData = {};
    
    forecasts.forEach(item => {
      const date = new Date(item.dt * 1000);
      const dateKey = date.toLocaleDateString();
      
      if (!dailyData[dateKey] || 
          new Date(item.dt * 1000).getHours() === 12) {
        dailyData[dateKey] = {
          date: dateKey,
          temp: item.main.temp,
          description: item.weather[0].description,
          icon: item.weather[0].icon
        };
      }
    });
    
    return Object.values(dailyData).slice(0, 5);
  }

  renderQuickAccess() {
    this.renderFavorites();
    this.renderSearchHistory();
  }

  renderFavorites() {
    const favoritesEl = document.getElementById('favorites-list');
    
    if (this.state.favorites.length === 0) {
      favoritesEl.innerHTML = '<p class="text-secondary">No favorites yet</p>';
      return;
    }
    
    favoritesEl.innerHTML = this.state.favorites.map(city => `
      <span class="quick-access-item" onclick="weatherApp.handleQuickAccessClick('${city}')">
        ${city}
      </span>
    `).join('');
  }

  renderSearchHistory() {
    const historyEl = document.getElementById('history-list');
    const recentHistory = this.state.searchHistory.slice(-5);
    
    if (recentHistory.length === 0) {
      historyEl.innerHTML = '<p class="text-secondary">No recent searches</p>';
      return;
    }
    
    historyEl.innerHTML = recentHistory.map(city => `
      <span class="quick-access-item" onclick="weatherApp.handleQuickAccessClick('${city}')">
        ${city}
      </span>
    `).join('');
  }

  updateFavoriteButton() {
    const btn = document.getElementById('add-favorite');
    const icon = btn.querySelector('i');
    const city = this.state.currentWeather?.name;
    
    if (!city) return;
    
    const isFavorite = this.state.favorites.includes(city);
    
    if (isFavorite) {
      icon.classList.remove('far');
      icon.classList.add('fas');
      btn.classList.add('active');
    } else {
      icon.classList.remove('fas');
      icon.classList.add('far');
      btn.classList.remove('active');
    }
  }

  // ===== Favorites Management =====
  toggleFavorite() {
    const city = this.state.currentWeather?.name;
    if (!city) return;
    
    const index = this.state.favorites.indexOf(city);
    
    if (index > -1) {
      this.state.favorites.splice(index, 1);
    } else {
      this.state.favorites.push(city);
    }
    
    this.renderFavorites();
    this.updateFavoriteButton();
    this.saveToStorage();
  }

  addToSearchHistory(city) {
    if (!city) return;
    
    // Remove if already exists
    const index = this.state.searchHistory.indexOf(city);
    if (index > -1) {
      this.state.searchHistory.splice(index, 1);
    }
    
    // Add to beginning
    this.state.searchHistory.unshift(city);
    
    // Keep only last 10 searches
    if (this.state.searchHistory.length > 10) {
      this.state.searchHistory = this.state.searchHistory.slice(0, 10);
    }
    
    this.renderSearchHistory();
    this.saveToStorage();
  }

  // ===== Theme Management =====
  toggleTheme() {
    this.state.theme = this.state.theme === 'light' ? 'dark' : 'light';
    this.applyTheme();
    this.saveToStorage();
  }

  applyTheme() {
    const themeToggleBtn = document.getElementById('theme-toggle');
    const icon = themeToggleBtn.querySelector('i');
    
    document.documentElement.setAttribute('data-theme', this.state.theme);
    
    if (this.state.theme === 'dark') {
      icon.classList.remove('fa-moon');
      icon.classList.add('fa-sun');
    } else {
      icon.classList.remove('fa-sun');
      icon.classList.add('fa-moon');
    }
  }

  // ===== Storage Methods =====
  saveToStorage() {
    const dataToSave = {
      favorites: this.state.favorites,
      searchHistory: this.state.searchHistory,
      theme: this.state.theme
    };
    
    localStorage.setItem('weatherApp', JSON.stringify(dataToSave));
  }

  loadFromStorage() {
    const saved = localStorage.getItem('weatherApp');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        this.state.favorites = parsed.favorites || [];
        this.state.searchHistory = parsed.searchHistory || [];
        this.state.theme = parsed.theme || 'light';
      } catch (error) {
        console.error('Error loading from storage:', error);
      }
    }
  }

  // ===== Utility Methods =====
  formatDate(dateString) {
    const date = new Date(dateString);
    const today = new Date();
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    
    if (dateString === today.toLocaleDateString()) {
      return 'Today';
    } else if (dateString === tomorrow.toLocaleDateString()) {
      return 'Tomorrow';
    }
    
    return date.toLocaleDateString('en-US', { 
      weekday: 'short', 
      month: 'short', 
      day: 'numeric' 
    });
  }
}

// ===== Initialize App =====
const weatherApp = new WeatherApp();