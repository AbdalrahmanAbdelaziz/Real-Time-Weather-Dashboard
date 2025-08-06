// API Configuration
const API_KEY = '4eb1106b61dc9b5cfc218c273ba3a2ac'; 
const BASE_URL = 'https://api.openweathermap.org/data/2.5';
const ICON_URL = 'https://openweathermap.org/img/wn/';

// DOM Elements
const cityInput = document.getElementById('city-input');
const searchBtn = document.getElementById('search-btn');
const locationBtn = document.getElementById('location-btn');
const loadingElement = document.getElementById('loading');
const errorElement = document.getElementById('error');
const currentWeatherElement = document.getElementById('current-weather');
const forecastElement = document.getElementById('forecast');
const savedCitiesList = document.getElementById('saved-cities-list');

// Default cities
const defaultCities = ['London', 'New York', 'Tokyo', 'Paris', 'Sydney'];
let savedCities = JSON.parse(localStorage.getItem('savedCities')) || defaultCities;

// Initialize the app
function init() {
    loadSavedCities();
    fetchWeatherForCurrentLocation();
    setupEventListeners();
}

// Set up event listeners
function setupEventListeners() {
    searchBtn.addEventListener('click', () => {
        const city = cityInput.value.trim();
        if (city) {
            fetchWeather(city);
        }
    });

    cityInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            const city = cityInput.value.trim();
            if (city) {
                fetchWeather(city);
            }
        }
    });

    locationBtn.addEventListener('click', fetchWeatherForCurrentLocation);
}

// Fetch weather for a city
async function fetchWeather(city) {
    showLoading();
    hideError();
    hideCurrentWeather();

    try {
        const [currentWeather, forecast] = await Promise.all([
            fetchCurrentWeather(city),
            fetchForecast(city)
        ]);

        displayCurrentWeather(currentWeather);
        displayForecast(forecast);
        
        // Add to saved cities if not already there
        if (!savedCities.includes(city)) {
            savedCities.unshift(city);
            if (savedCities.length > 5) {
                savedCities.pop();
            }
            saveCitiesToLocalStorage();
            loadSavedCities();
        }

        cityInput.value = '';
        updateBackground(currentWeather.weather[0].main);
    } catch (error) {
        console.error('Error fetching weather data:', error);
        showError();
    } finally {
        hideLoading();
    }
}

// Fetch current weather
async function fetchCurrentWeather(city) {
    const response = await fetch(`${BASE_URL}/weather?q=${city}&units=metric&appid=${API_KEY}`);
    if (!response.ok) {
        throw new Error('City not found');
    }
    return await response.json();
}

// Fetch forecast
async function fetchForecast(city) {
    const response = await fetch(`${BASE_URL}/forecast?q=${city}&units=metric&appid=${API_KEY}`);
    if (!response.ok) {
        throw new Error('Forecast not available');
    }
    const data = await response.json();
    
    // Group forecast by day and get one entry per day
    const forecastByDay = {};
    data.list.forEach(item => {
        const date = new Date(item.dt * 1000).toLocaleDateString();
        if (!forecastByDay[date] || new Date(item.dt * 1000).getHours() === 12) {
            forecastByDay[date] = item;
        }
    });
    
    // Convert to array and get next 3 days
    return Object.values(forecastByDay).slice(1, 4);
}

// Fetch weather for current location
function fetchWeatherForCurrentLocation() {
    if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
            async (position) => {
                const { latitude, longitude } = position.coords;
                showLoading();
                hideError();
                hideCurrentWeather();

                try {
                    const [currentWeather, forecast] = await Promise.all([
                        fetch(`${BASE_URL}/weather?lat=${latitude}&lon=${longitude}&units=metric&appid=${API_KEY}`).then(res => res.json()),
                        fetch(`${BASE_URL}/forecast?lat=${latitude}&lon=${longitude}&units=metric&appid=${API_KEY}`).then(res => res.json())
                    ]);

                    displayCurrentWeather(currentWeather);
                    
                    // Process forecast data
                    const forecastByDay = {};
                    forecast.list.forEach(item => {
                        const date = new Date(item.dt * 1000).toLocaleDateString();
                        if (!forecastByDay[date] || new Date(item.dt * 1000).getHours() === 12) {
                            forecastByDay[date] = item;
                        }
                    });
                    
                    const threeDayForecast = Object.values(forecastByDay).slice(1, 4);
                    displayForecast(threeDayForecast);

                    // Add to saved cities if not already there
                    const city = currentWeather.name;
                    if (!savedCities.includes(city)) {
                        savedCities.unshift(city);
                        if (savedCities.length > 5) {
                            savedCities.pop();
                        }
                        saveCitiesToLocalStorage();
                        loadSavedCities();
                    }
                    
                    updateBackground(currentWeather.weather[0].main);
                } catch (error) {
                    console.error('Error fetching weather data:', error);
                    showError();
                } finally {
                    hideLoading();
                }
            },
            (error) => {
                console.error('Geolocation error:', error);
                // Default to first saved city if geolocation fails
                fetchWeather(savedCities[0]);
            }
        );
    } else {
        // Geolocation not supported, default to first saved city
        fetchWeather(savedCities[0]);
    }
}

// Display current weather
function displayCurrentWeather(data) {
    const { name, main, weather, wind, clouds, sys, dt } = data;
    const iconCode = weather[0].icon;
    const weatherCondition = weather[0].main.toLowerCase().replace(' ', '-');
    
    currentWeatherElement.innerHTML = `
        <div class="current-weather-header">
            <h2 class="current-city">${name}, ${sys.country}</h2>
            <p class="current-date">${new Date(dt * 1000).toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</p>
        </div>
        <div class="current-weather-main">
            <div>
                <div class="current-temp">${Math.round(main.temp)}<span>°C</span></div>
                <div class="current-weather-desc">${weather[0].description}</div>
            </div>
            <i class="wi wi-owm-${iconCode} current-weather-icon"></i>
        </div>
        <div class="current-details">
            <div class="detail-item">
                <i class="wi wi-humidity"></i>
                <div>
                    <div class="detail-label">Humidity</div>
                    <div class="detail-value">${main.humidity}%</div>
                </div>
            </div>
            <div class="detail-item">
                <i class="wi wi-strong-wind"></i>
                <div>
                    <div class="detail-label">Wind</div>
                    <div class="detail-value">${wind.speed} m/s</div>
                </div>
            </div>
            <div class="detail-item">
                <i class="wi wi-barometer"></i>
                <div>
                    <div class="detail-label">Pressure</div>
                    <div class="detail-value">${main.pressure} hPa</div>
                </div>
            </div>
            <div class="detail-item">
                <i class="wi wi-cloud"></i>
                <div>
                    <div class="detail-label">Cloudiness</div>
                    <div class="detail-value">${clouds.all}%</div>
                </div>
            </div>
        </div>
    `;
    
    showCurrentWeather();
}

// Display forecast
function displayForecast(forecastData) {
    forecastElement.innerHTML = forecastData.map(day => {
        const date = new Date(day.dt * 1000);
        const iconCode = day.weather[0].icon;
        
        return `
            <div class="forecast-day">
                <div class="forecast-date">${date.toLocaleDateString('en-US', { weekday: 'short' })}</div>
                <i class="wi wi-owm-${iconCode} forecast-icon"></i>
                <div class="forecast-temp">
                    <span class="forecast-temp-high">${Math.round(day.main.temp_max)}°</span>
                    <span class="forecast-temp-low">${Math.round(day.main.temp_min)}°</span>
                </div>
            </div>
        `;
    }).join('');
}

// Update background based on weather condition
function updateBackground(weatherCondition) {
    // Remove all weather classes
    document.body.classList.remove(
        'clear-sky', 'few-clouds', 'scattered-clouds', 'broken-clouds',
        'shower-rain', 'rain', 'thunderstorm', 'snow', 'mist', 'haze', 'fog'
    );
    
    // Add appropriate class based on weather condition
    const conditionMap = {
        'Clear': 'clear-sky',
        'Clouds': 'few-clouds',
        'Scattered Clouds': 'scattered-clouds',
        'Broken Clouds': 'broken-clouds',
        'Shower Rain': 'shower-rain',
        'Rain': 'rain',
        'Thunderstorm': 'thunderstorm',
        'Snow': 'snow',
        'Mist': 'mist',
        'Haze': 'haze',
        'Fog': 'fog'
    };
    
    if (conditionMap[weatherCondition]) {
        document.body.classList.add(conditionMap[weatherCondition]);
    } else {
        document.body.classList.add('clear-sky'); // Default
    }
}

// Load saved cities
function loadSavedCities() {
    savedCitiesList.innerHTML = savedCities.map(city => `
        <div class="saved-city" data-city="${city}">
            <span class="saved-city-name">${city}</span>
            <span class="saved-city-remove" data-city="${city}">×</span>
        </div>
    `).join('');

    // Add event listeners to saved city items
    document.querySelectorAll('.saved-city').forEach(item => {
        item.addEventListener('click', (e) => {
            // Ignore clicks on the remove button
            if (e.target.classList.contains('saved-city-remove')) {
                e.stopPropagation();
                const cityToRemove = e.target.dataset.city;
                savedCities = savedCities.filter(city => city !== cityToRemove);
                saveCitiesToLocalStorage();
                loadSavedCities();
                
                // If we removed the currently displayed city, show the first saved city
                if (currentWeatherElement.style.display === 'block' && 
                    currentWeatherElement.querySelector('.current-city').textContent.startsWith(cityToRemove)) {
                    if (savedCities.length > 0) {
                        fetchWeather(savedCities[0]);
                    } else {
                        hideCurrentWeather();
                    }
                }
            } else {
                const city = item.dataset.city;
                fetchWeather(city);
            }
        });
    });
}

// Save cities to localStorage
function saveCitiesToLocalStorage() {
    localStorage.setItem('savedCities', JSON.stringify(savedCities));
}

// UI Helper Functions
function showLoading() {
    loadingElement.style.display = 'block';
}

function hideLoading() {
    loadingElement.style.display = 'none';
}

function showError() {
    errorElement.style.display = 'block';
}

function hideError() {
    errorElement.style.display = 'none';
}

function showCurrentWeather() {
    currentWeatherElement.style.display = 'block';
}

function hideCurrentWeather() {
    currentWeatherElement.style.display = 'none';
}

// Initialize the app when the page loads
document.addEventListener('DOMContentLoaded', init);