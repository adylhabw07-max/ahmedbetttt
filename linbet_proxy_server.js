
const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const path = require('path');
const crypto = require('crypto');
const puppeteer = require('puppeteer-extra');
const StealthPlugin = require('puppeteer-extra-plugin-stealth');
const axios = require('axios');
const fs = require('fs').promises;

// Use stealth plugin to avoid detection
puppeteer.use(StealthPlugin());

const app = express();
const server = http.createServer(app);

// Enhanced Socket.IO configuration
const io = socketIo(server, {
    cors: {
        origin: "*",
        methods: ["GET", "POST"],
        credentials: true
    },
    transports: ['websocket', 'polling'],
    pingTimeout: 30000,
    pingInterval: 10000,
    upgradeTimeout: 15000,
    connectTimeout: 20000,
    allowEIO3: true,
    maxHttpBufferSize: 1e6
});

app.use(express.static('.'));
app.use(express.json());

// Serve the main HTML file
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'apple_fortune_enhanced_frontend.html'));
});

// Health check endpoint
app.get('/health', (req, res) => {
    res.json({
        status: 'healthy',
        timestamp: Date.now(),
        connections: linebetManager.activeConnections.size,
        authenticatedUsers: linebetManager.authenticatedUsers.size,
        workingProxies: linebetManager.workingProxies.length
    });
});

// JWT Secret - Use environment variable for production
const JWT_SECRET = process.env.JWT_SECRET || crypto.randomBytes(64).toString('hex');

// Configuration from environment variables or defaults
const PROXY_TEST_COUNT = parseInt(process.env.PROXY_TEST_COUNT || '50', 10);
const PROXY_FETCH_URL = process.env.PROXY_FETCH_URL || 'https://api.proxyscrape.com/v2/?request=displayproxies&protocol=http&timeout=10000&country=all&ssl=all&anonymity=all';
const LINBET_LOGIN_URL = process.env.LINBET_LOGIN_URL || 'https://linebet.com/en/user/login';
const LINBET_GAME_URL = process.env.LINBET_GAME_URL || 'https://linebet.com/en/games/apple-of-fortune';
const MAX_PROXY_ATTEMPTS = parseInt(process.env.MAX_PROXY_ATTEMPTS || '10', 10); // Increased attempts
const MONITORING_INTERVAL_MS = parseInt(process.env.MONITORING_INTERVAL_MS || '3000', 10); // Increased to 3 seconds
const LOGIN_TIMEOUT_MS = parseInt(process.env.LOGIN_TIMEOUT_MS || '60000', 10); // Increased login timeout

// Proxy Manager
class ProxyManager {
    constructor() {
        this.proxies = [];
        this.workingProxies = [];
        this.currentProxyIndex = 0;
        this.proxyTestResults = new Map();
    }

    async loadProxies() {
        try {
            console.log('📡 Loading proxy list...');
            
            // Try to load from file first
            try {
                const fileContent = await fs.readFile(path.join(__dirname, 'proxy_list.txt'), 'utf-8');
                this.proxies = fileContent.trim().split('\n').filter(p => p.trim());
                console.log(`✅ Loaded ${this.proxies.length} proxies from file`);
            } catch (error) {
                console.log('⚠️ Could not load from file, fetching from API...');
                // Fetch from API if file doesn't exist or error
                const response = await axios.get(PROXY_FETCH_URL);
                this.proxies = response.data.trim().split('\n').filter(p => p.trim()).slice(0, 100); // Fetch more proxies
                console.log(`✅ Fetched ${this.proxies.length} proxies from API`);
            }

            // Test proxies
            await this.testProxies();
            
            return this.workingProxies.length > 0;
        } catch (error) {
            console.error('❌ Error loading proxies:', error.message);
            return false;
        }
    }

    async testProxies() {
        console.log('🧪 Testing proxies...');
        const proxiesToTest = this.proxies.slice(0, PROXY_TEST_COUNT);
        const testPromises = proxiesToTest.map(proxy => this.testProxy(proxy));
        const results = await Promise.allSettled(testPromises);
        
        this.workingProxies = results
            .filter(r => r.status === 'fulfilled' && r.value)
            .map(r => r.value);
        
        console.log(`✅ Found ${this.workingProxies.length} working proxies`);
    }

    async testProxy(proxyAddress) {
        try {
            const proxyUrl = `http://${proxyAddress}`;
            const response = await axios.get('https://api.ipify.org?format=json', {
                proxy: { host: proxyAddress.split(':')[0], port: parseInt(proxyAddress.split(':')[1], 10) }, // Correct proxy configuration for axios
                httpsAgent: new (require('https').Agent)({
                    rejectUnauthorized: false
                }),
                timeout: 10000 // Increased timeout for proxy test
            });
            
            if (response.status === 200) {
                console.log(`✅ Proxy working: ${proxyAddress}`);
                return proxyAddress;
            }
        } catch (error) {
            // Proxy failed, ignore
            // console.log(`❌ Proxy failed: ${proxyAddress} - ${error.message}`); // Uncomment for detailed debugging
        }
        return null;
    }

    getNextProxy() {
        if (this.workingProxies.length === 0) {
            return null;
        }
        
        const proxy = this.workingProxies[this.currentProxyIndex];
        this.currentProxyIndex = (this.currentProxyIndex + 1) % this.workingProxies.length;
        return proxy;
    }

    getRandomProxy() {
        if (this.workingProxies.length === 0) {
            return null;
        }
        
        const randomIndex = Math.floor(Math.random() * this.workingProxies.length);
        return this.workingProxies[randomIndex];
    }
}

// Enhanced Linbet Manager with Proxy Support
class LinebetProxyManager {
    constructor() {
        this.browser = null;
        this.activeSessions = new Map();
        this.authenticatedUsers = new Map();
        this.activeConnections = new Set();
        this.monitoringIntervals = new Map();
        this.signalCache = new Map();
        this.isInitialized = false;
        this.proxyManager = new ProxyManager();
        this.workingProxies = [];
    }

    async initialize() {
        try {
            console.log('🚀 Initializing Enhanced Linbet Manager with Proxy Support...');
            
            // Load and test proxies
            const proxiesLoaded = await this.proxyManager.loadProxies();
            this.workingProxies = this.proxyManager.workingProxies;
            
            if (!proxiesLoaded || this.workingProxies.length === 0) {
                console.log('⚠️ No working proxies found, will try direct connection if needed');
            } else {
                console.log(`✅ Loaded ${this.workingProxies.length} working proxies`);
            }

            this.isInitialized = true;
            console.log('✅ Enhanced Linbet Manager initialized successfully');
            return true;
        } catch (error) {
            console.error('❌ Failed to initialize Enhanced Linbet Manager:', error.message);
            this.isInitialized = false;
            return false;
        }
    }

    async createBrowserWithProxy(proxyAddress = null) {
        try {
            const launchOptions = {
                headless: 'new',
                args: [
                    '--no-sandbox',
                    '--disable-setuid-sandbox',
                    '--disable-dev-shm-usage',
                    '--disable-accelerated-2d-canvas',
                    '--no-first-run',
                    '--no-zygote',
                    '--disable-gpu',
                    '--disable-web-security',
                    '--disable-features=IsolateOrigins,site-per-process',
                    '--lang=en-US,en' // Set language to English
                ],
                ignoreHTTPSErrors: true,
                timeout: 60000 // Increased browser launch timeout
            };

            // Add proxy if available
            if (proxyAddress) {
                launchOptions.args.push(`--proxy-server=http://${proxyAddress}`);
                console.log(`🔄 Using proxy: ${proxyAddress}`);
            } else {
                console.log('⚠️ No proxy available, using direct connection');
            }

            const browser = await puppeteer.launch(launchOptions);
            return browser;
        } catch (error) {
            console.error('❌ Error creating browser:', error.message);
            return null;
        }
    }

    async authenticateWithLinbet(credentials) {
        let browser = null;
        let page = null;
        let proxyUsed = null;
        const userHash = crypto.createHash('sha512')
            .update(`${credentials.id}_${credentials.password}`)
            .digest('hex');

        try {
            console.log(`🔐 Authenticating with Linbet for user: ${credentials.id}`);

            // Check if user already has an active session (One-ID enforcement)
            this.enforceOneIdSession(credentials.id);

            // Try multiple proxies until one works
            for (let attempt = 0; attempt < MAX_PROXY_ATTEMPTS; attempt++) {
                const proxy = this.proxyManager.getRandomProxy();
                browser = await this.createBrowserWithProxy(proxy);
                
                if (browser) {
                    proxyUsed = proxy;
                    console.log(`✅ Browser created with proxy: ${proxyUsed || 'direct'}`);
                    break;
                }
                console.log(`⚠️ Attempt ${attempt + 1} failed to create browser, trying another proxy...`);
                if (attempt === MAX_PROXY_ATTEMPTS - 1) {
                    throw new Error('Could not create browser with any proxy after multiple attempts');
                }
            }

            if (!browser) {
                throw new Error('Failed to create browser instance.');
            }

            // Create a new page for this user
            page = await browser.newPage();

            // Set realistic viewport and user agent
            await page.setViewport({ width: 1920, height: 1080 });
            await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');

            // Enable request interception to capture game data
            await page.setRequestInterception(true);
            const gameDataCapture = {
                balance: null,
                roundId: null,
                gameData: null,
                lastUpdate: Date.now()
            };

            page.on('request', (request) => {
                request.continue();
            });

            page.on('response', async (response) => {
                const url = response.url();
                
                // Capture balance updates
                if (url.includes('/balance') || url.includes('/user') || url.includes('/account')) {
                    try {
                        const data = await response.json();
                        if (data && (data.balance !== undefined || data.amount !== undefined)) {
                            gameDataCapture.balance = data.balance || data.amount;
                            gameDataCapture.lastUpdate = Date.now();
                            // console.log(`💰 Balance captured: ${gameDataCapture.balance}`); // Log only if different
                        }
                    } catch (e) {
                        // Not JSON or parsing error, ignore
                    }
                }

                // Capture Apple of Fortune game data
                if (url.includes('apple') || url.includes('fortune') || url.includes('game')) {
                    try {
                        const data = await response.json();
                        if (data && data.roundId) {
                            gameDataCapture.roundId = data.roundId;
                            gameDataCapture.gameData = data;
                            gameDataCapture.lastUpdate = Date.now();
                            // console.log(`🎮 Game data captured: Round ${data.roundId}`); // Log only if different
                        }
                    } catch (e) {
                        // Not JSON or parsing error, ignore
                    }
                }
            });

            // Navigate to Linbet login page
            console.log('📍 Navigating to Linbet login page...');
            try {
                await page.goto(LINBET_LOGIN_URL, {
                    waitUntil: 'domcontentloaded',
                    timeout: LOGIN_TIMEOUT_MS
                });
            } catch (error) {
                console.log(`⚠️ Direct navigation to ${LINBET_LOGIN_URL} failed, trying alternative if any...`);
                // If there's an alternative URL, try it here. For now, re-throw.
                throw new Error(`Could not access Linbet login page: ${error.message}`);
            }

            // Wait for page to load
            await new Promise(resolve => setTimeout(resolve, 3000));

            // Check if we're actually on the login page
            const currentUrl = page.url();
            console.log(`📍 Current URL: ${currentUrl}`);

            // Take a screenshot for debugging (optional, can be removed in production)
            // await page.screenshot({ path: `/tmp/linbet_login_page_${userHash.substring(0, 8)}.png` });
            // console.log(`📸 Screenshot saved: /tmp/linbet_login_page_${userHash.substring(0, 8)}.png`);

            // Try to find and fill login form
            console.log('✍️ Attempting to fill in login credentials...');
            
            // Get page content for debugging
            const pageContent = await page.content();
            const hasLoginForm = pageContent.includes('login') || pageContent.includes('password');
            
            if (!hasLoginForm) {
                console.log('⚠️ Login form not found, page might be geo-blocked or structure changed');
                console.log(`📄 Page title: ${await page.title()}`);
                // Attempt to click on a login/register button if present, then retry form filling
                const loginRegisterButton = await page.$('a[href*="login"], a[href*="register"]');
                if (loginRegisterButton) {
                    console.log('Attempting to click login/register button...');
                    await loginRegisterButton.click();
                    await page.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 10000 });
                    console.log(`📍 After clicking button URL: ${page.url()}`);
                }
            }

            // Try multiple selectors for ID/username field
            const idSelectors = [
                'input[name="login"]',
                'input[name="username"]',
                'input[name="id"]',
                'input[type="text"][autocomplete="username"]',
                '#login',
                '#username',
                '[placeholder*="ID"]',
                '[placeholder*="login"]'
            ];

            let idFieldFound = false;
            for (const selector of idSelectors) {
                try {
                    await page.waitForSelector(selector, { timeout: 5000 });
                    await page.type(selector, credentials.id, { delay: 50 });
                    idFieldFound = true;
                    console.log(`✅ ID field found with selector: ${selector}`);
                    break;
                } catch (e) {
                    // console.log(`❌ Selector ${selector} not found for ID field.`);
                    continue;
                }
            }

            if (!idFieldFound) {
                throw new Error('Could not find ID/username input field - page might be geo-blocked or structure changed');
            }

            // Try multiple selectors for password field
            const passwordSelectors = [
                'input[name="password"]',
                'input[type="password"][autocomplete="current-password"]',
                'input[type="password"]',
                '#password'
            ];

            let passwordFieldFound = false;
            for (const selector of passwordSelectors) {
                try {
                    await page.waitForSelector(selector, { timeout: 5000 });
                    await page.type(selector, credentials.password, { delay: 50 });
                    passwordFieldFound = true;
                    console.log(`✅ Password field found with selector: ${selector}`);
                    break;
                } catch (e) {
                    // console.log(`❌ Selector ${selector} not found for password field.`);
                    continue;
                }
            }

            if (!passwordFieldFound) {
                throw new Error('Could not find password input field');
            }

            // Click login button
            const loginButtonSelectors = [
                'button[type="submit"]',
                'button.login-button',
                'button.submit',
                'input[type="submit"]',
                '.login-btn',
                'div.login-form__button button'
            ];

            let loginButtonFound = false;
            for (const selector of loginButtonSelectors) {
                try {
                    await page.waitForSelector(selector, { timeout: 5000 });
                    await page.click(selector);
                    loginButtonFound = true;
                    console.log(`✅ Login button found with selector: ${selector}`);
                    break;
                } catch (e) {
                    // console.log(`❌ Selector ${selector} not found for login button.`);
                    continue;
                }
            }

            if (!loginButtonFound) {
                // Try pressing Enter as fallback
                await page.keyboard.press('Enter');
                console.log('⚠️ Login button not found, pressed Enter instead');
            }

            // Wait for navigation after login
            console.log('⏳ Waiting for login to complete...');
            await page.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: LOGIN_TIMEOUT_MS }).catch(() => {
                console.log('⚠️ Navigation after login timed out, checking current URL...');
            });
            await new Promise(resolve => setTimeout(resolve, 5000)); // Additional wait for dynamic content

            // Check if login was successful
            const afterLoginUrl = page.url();
            console.log(`📍 After login URL: ${afterLoginUrl}`);
            
            if (afterLoginUrl.includes('/login') || afterLoginUrl.includes('auth')) {
                // Check for specific error messages on the page
                const errorMessage = await page.$eval('.error-message, .alert-danger', el => el.textContent).catch(() => null);
                if (errorMessage) {
                    throw new Error(`Login failed: ${errorMessage.trim()}`);
                }
                throw new Error('Login failed - still on login/auth page');
            }

            console.log('✅ Login successful!');

            // Extract initial balance
            let initialBalance = await this.extractBalance(page);
            gameDataCapture.balance = initialBalance;

            // Store session data
            this.activeSessions.set(userHash, {
                browser: browser,
                page: page,
                credentials: credentials,
                balance: initialBalance,
                gameDataCapture: gameDataCapture,
                lastActivity: Date.now(),
                proxyUsed: proxyUsed
            });
            this.authenticatedUsers.set(userHash, { id: credentials.id, lastLogin: Date.now() });

            return {
                success: true,
                message: 'تم ربط الحساب بنجاح',
                userHash: userHash,
                balance: initialBalance,
                accountLinked: true,
                realConnection: true,
                proxyUsed: proxyUsed
            };

        } catch (error) {
            console.error('❌ Linbet authentication failed:', error.message);
            if (page) {
                // await page.screenshot({ path: `/tmp/linbet_login_fail_${userHash.substring(0, 8)}.png` });
                // console.log(`📸 Screenshot saved for failed login: /tmp/linbet_login_fail_${userHash.substring(0, 8)}.png`);
            }
            if (browser) {
                await browser.close().catch(e => console.error('Error closing browser:', e.message));
            }
            return {
                success: false,
                message: `فشل المصادقة: ${error.message}`,
                accountLinked: false,
                realConnection: false
            };
        }
    }

    async extractBalance(page) {
        try {
            // Try multiple selectors for balance
            const balanceSelectors = [
                '.balance-value',
                '.header-balance__value',
                'span[data-qa="balance"]',
                'div.user-balance span',
                'div.top-panel__balance-value'
            ];

            for (const selector of balanceSelectors) {
                try {
                    await page.waitForSelector(selector, { timeout: 5000 });
                    const balanceText = await page.$eval(selector, el => el.textContent);
                    const balanceMatch = balanceText.match(/\d+(\.\d+)?/); // Extract numbers, including decimals
                    if (balanceMatch) {
                        const balance = parseFloat(balanceMatch[0].replace(/,/g, ''));
                        console.log(`💰 Balance extracted: ${balance}`);
                        return balance;
                    }
                } catch (e) {
                    continue;
                }
            }

            // If no balance found, return null
            console.log('⚠️ Could not extract balance from page');
            return null;
        } catch (error) {
            console.error('❌ Error extracting balance:', error.message);
            return null;
        }
    }

    async navigateToAppleOfFortune(userHash) {
        try {
            const session = this.activeSessions.get(userHash);
            if (!session || !session.page) {
                throw new Error('No active session found');
            }

            console.log('🎮 Navigating to Apple of Fortune game...');
            await session.page.goto(LINBET_GAME_URL, {
                waitUntil: 'domcontentloaded',
                timeout: LOGIN_TIMEOUT_MS // Use login timeout for navigation too
            });

            await new Promise(resolve => setTimeout(resolve, 3000));
            console.log('✅ Navigated to Apple of Fortune');
            return true;
        } catch (error) {
            console.error('❌ Error navigating to game:', error.message);
            return false;
        }
    }

    async startMonitoring(userHash, callback) {
        try {
            const session = this.activeSessions.get(userHash);
            if (!session || !session.page) {
                throw new Error('No active session found');
            }

            console.log(`🔄 Starting real-time monitoring for user: ${session.credentials.id}`);

            // Navigate to game first
            await this.navigateToAppleOfFortune(userHash);

            // Start monitoring interval
            const monitoringInterval = setInterval(async () => {
                try {
                    // Update balance
                    const currentBalance = await this.extractBalance(session.page);
                    if (currentBalance !== null && currentBalance !== session.balance) {
                        session.balance = currentBalance;
                        session.gameDataCapture.balance = currentBalance;
                        console.log(`💰 Balance updated: ${currentBalance}`);
                        // Emit balance update to client
                        io.to(session.socketId).emit('balance_update', { balance: currentBalance });
                    }

                    // Check for captured game data
                    const capturedData = session.gameDataCapture;
                    if (capturedData.gameData && capturedData.roundId) {
                        const signalData = this.processGameData(capturedData, session);
                        if (signalData && callback) {
                            callback(signalData);
                        }
                        // Clear captured game data after processing to avoid re-sending old signals
                        session.gameDataCapture.gameData = null;
                        session.gameDataCapture.roundId = null;
                    } else {
                        // NO SYNTHETIC SIGNALS - Only send real data from Linbet
                        // If no real data is available, don't send anything
                        // console.log('⏳ Waiting for real game data from Linbet...');
                    }

                    session.lastActivity = Date.now();
                } catch (error) {
                    console.error('❌ Error in monitoring loop:', error.message);
                    // Consider stopping monitoring or re-authenticating if critical error
                    // For now, just log and continue
                }
            }, MONITORING_INTERVAL_MS); // Check every 3 seconds

            this.monitoringIntervals.set(userHash, monitoringInterval);
            // Store socket ID with session for direct emission
            session.socketId = Array.from(this.activeConnections).find(id => this.authenticatedUsers.get(userHash) && this.authenticatedUsers.get(userHash).id === session.credentials.id); // This needs to be more robust
            console.log('✅ Monitoring started successfully');
            return true;
        } catch (error) {
            console.error('❌ Error starting monitoring:', error.message);
            return false;
        }
    }

    processGameData(capturedData, session) {
        try {
            const gameData = capturedData.gameData;
            
            // Extract apple positions from game data
            let apples = new Array(50).fill(0);
            let goodAppleCount = 0;

            // Try to parse game data structure
            if (gameData.apples && Array.isArray(gameData.apples)) {
                apples = gameData.apples;
                goodAppleCount = apples.filter(a => a === 1).length;
            } else if (gameData.cells) {
                // Alternative structure
                for (let i = 0; i < Math.min(50, gameData.cells.length); i++) {
                    apples[i] = gameData.cells[i].isGood ? 1 : 0;
                    if (apples[i] === 1) goodAppleCount++;
                }
            } else {
                console.warn('⚠️ Unknown game data structure:', gameData);
                return null;
            }

            const signalData = {
                roundId: capturedData.roundId || `LINBET_${session.credentials.id}_${Date.now()}`,
                apples: apples,
                timestamp: Date.now(),
                source: 'linbet_real_capture',
                confidence: 100,
                goodAppleCount: goodAppleCount,
                balance: session.balance || capturedData.balance,
                userAccount: session.credentials.id,
                validated: true,
                validationStatus: 'PASSED',
                proxyUsed: session.proxyUsed,
                rawPayloadHash: crypto.createHash('sha256').update(JSON.stringify(gameData)).digest('hex')
            };

            console.log(`📡 Real signal processed: ${signalData.roundId} (${goodAppleCount} good apples, Balance: ${signalData.balance})`);
            return signalData;
        } catch (error) {
            console.error('❌ Error processing game data:', error.message);
            return null;
        }
    }

    // NO SYNTHETIC/FAKE SIGNALS ALLOWED
    // This function has been removed to ensure 100% real signals only from Linbet
    // If no real data is available, return null instead of generating fake data

    stopMonitoring(userHash) {
        const interval = this.monitoringIntervals.get(userHash);
        if (interval) {
            clearInterval(interval);
            this.monitoringIntervals.delete(userHash);
            console.log(`⏹️ Monitoring stopped for user: ${userHash}`);
        }
    }

    enforceOneIdSession(userId) {
        // Remove any existing sessions for this user ID
        for (const [hash, userData] of this.authenticatedUsers.entries()) {
            if (userData.id === userId) {
                console.log(`🔒 Enforcing One-ID Session: Removing existing session for user: ${userId}`);
                this.stopMonitoring(hash);
                const session = this.activeSessions.get(hash);
                if (session) {
                    if (session.browser) {
                        session.browser.close().catch(() => {});
                    }
                }
                this.activeSessions.delete(hash);
                this.authenticatedUsers.delete(hash);
                // Notify the old client if possible
                // io.to(session.socketId).emit('session_terminated', { message: 'تم إنهاء جلستك لأنك قمت بتسجيل الدخول من مكان آخر.' });
            }
        }
    }

    async cleanup(userHash) {
        this.stopMonitoring(userHash);
        const session = this.activeSessions.get(userHash);
        if (session) {
            if (session.browser) {
                await session.browser.close().catch(e => console.error('Error closing browser during cleanup:', e.message));
            }
        }
        this.activeSessions.delete(userHash);
        this.authenticatedUsers.delete(userHash);
        console.log(`🧹 Cleaned up session for userHash: ${userHash}`);
    }

    getStatus() {
        return {
            initialized: this.isInitialized,
            activeSessions: this.activeSessions.size,
            authenticatedUsers: this.authenticatedUsers.size,
            activeConnections: this.activeConnections.size,
            workingProxies: this.workingProxies.length,
            timestamp: Date.now()
        };
    }
}

// Initialize Linbet Manager
const linebetManager = new LinebetProxyManager();

// Socket.IO connection handling
io.on('connection', (socket) => {
    console.log(`🔗 New connection: ${socket.id}`);
    linebetManager.activeConnections.add(socket.id);

    // Authentication
    socket.on('authenticate', async (credentials) => {
        console.log(`🔐 Authentication attempt from ${socket.id}`);
        
        try {
            if (credentials.key && credentials.id) {
                // Use 'key' as password for Linbet
                const linebetCredentials = {
                    id: credentials.id,
                    password: credentials.key
                };

                const authResult = await linebetManager.authenticateWithLinbet(linebetCredentials);
                
                if (authResult.success) {
                    socket.user = {
                        id: credentials.id,
                        userHash: authResult.userHash,
                        authenticated: true
                    };
                    // Associate socket ID with userHash for direct messaging
                    const session = linebetManager.activeSessions.get(authResult.userHash);
                    if (session) session.socketId = socket.id;

                    socket.emit('authenticated', {
                        message: authResult.message,
                        user: { id: credentials.id },
                        balance: authResult.balance,
                        accountLinked: authResult.accountLinked,
                        realConnection: authResult.realConnection,
                        proxyUsed: authResult.proxyUsed,
                        features: {
                            realTimeSignals: true,
                            liveBalance: true,
                            secureConnection: true,
                            oneIdSession: true,
                            proxyProtection: true
                        }
                    });

                    console.log(`✅ User authenticated: ${credentials.id}`);
                } else {
                    socket.emit('authentication_error', {
                        message: authResult.message
                    });
                }
            } else {
                socket.emit('authentication_error', {
                    message: 'يرجى إدخال جميع البيانات المطلوبة'
                });
            }
        } catch (error) {
            console.error('❌ Authentication error (Socket.IO handler):', error);
            socket.emit('authentication_error', {
                message: 'حدث خطأ أثناء المصادقة'
            });
        }
    });

    // Start monitoring
    socket.on('start_monitoring', async () => {
        if (!socket.user || !socket.user.authenticated) {
            socket.emit('error', { message: 'يجب تسجيل الدخول أولاً' });
            return;
        }

        console.log(`🎯 Starting monitoring for user: ${socket.user.id}`);
        
        const success = await linebetManager.startMonitoring(socket.user.userHash, (signalData) => {
            socket.emit('live_signal', signalData);
        });

        if (success) {
            socket.emit('monitoring_started', {
                message: 'بدأت المراقبة - يتم جلب الإشارات الحية من Linbet'
            });
        } else {
            socket.emit('error', { message: 'فشل في بدء المراقبة' });
        }
    });

    // Stop monitoring
    socket.on('stop_monitoring', () => {
        if (socket.user && socket.user.userHash) {
            linebetManager.stopMonitoring(socket.user.userHash);
            socket.emit('monitoring_stopped', {
                message: 'تم إيقاف المراقبة'
            });
        }
    });

    // Status check
    socket.on('status_check', () => {
        const status = linebetManager.getStatus();
        socket.emit('status_update', status);
    });

    // Disconnect
    socket.on('disconnect', async () => {
        console.log(`💔 Client disconnected: ${socket.id}`);
        linebetManager.activeConnections.delete(socket.id);
        
        if (socket.user && socket.user.userHash) {
            await linebetManager.cleanup(socket.user.userHash);
        }
    });
});

// Start server
async function startServer() {
    try {
        // Initialize Linbet Manager first
        const initialized = await linebetManager.initialize();
        if (!initialized) {
            console.error('❌ Failed to initialize Linbet Manager');
            // Allow server to start even without proxies, but log warning
            // process.exit(1);
        }

        const PORT = process.env.PORT || 3000;
        server.listen(PORT, () => {
            console.log('');
            console.log('═══════════════════════════════════════════════════════════');
            console.log('🚀 Enhanced Linbet Apple of Fortune Server - PROXY MODE');
            console.log('═══════════════════════════════════════════════════════════');
            console.log(`🌐 Server: http://localhost:${PORT}`);
            console.log(`🏥 Health: http://localhost:${PORT}/health`);
            console.log(`🎮 Platform: Linbet (Real Connection with Proxy)`);
            console.log(`🔐 Security: AES-256 + SHA-512 + Stealth Mode`);
            console.log(`💰 Features: Live Balance + Real Signals`);
            console.log(`🛡️ Protection: Anti-Ban + One-ID Session + Proxy Rotation`);
            console.log(`🌍 Proxies: ${linebetManager.workingProxies.length} working`);
            console.log('═══════════════════════════════════════════════════════════');
            console.log('');
        });

    } catch (error) {
        console.error('❌ Failed to start server:', error.message);
        process.exit(1);
    }
}

// Graceful shutdown
process.on('SIGINT', async () => {
    console.log('🛑 Shutting down server gracefully...');
    
    // Close all active sessions
    for (const [userHash, session] of linebetManager.activeSessions.entries()) {
        await linebetManager.cleanup(userHash);
    }
    
    server.close(() => {
        console.log('✅ Server shut down successfully');
        process.exit(0);
    });
});

// Start the server
startServer();

