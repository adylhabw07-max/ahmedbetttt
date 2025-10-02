# 🍎 Apple of Fortune Bot - Enhanced Linbet Edition

## 📋 نظرة عامة

تطبيق متقدم للاتصال بمنصة **Linbet** وجلب إشارات لعبة **Apple of Fortune** في الوقت الفعلي. يتميز التطبيق بأعلى مستويات الأمان والحماية ضد الكشف والحظر.

---

## ✨ الميزات الرئيسية

### 🔐 الأمان والحماية
- **تشفير AES-256 + SHA-512** لجميع البيانات الحساسة
- **JWT Authentication** لجلسات آمنة
- **One-ID Session** - جلسة واحدة لكل معرف مستخدم
- **Stealth Mode** باستخدام `puppeteer-extra-plugin-stealth`
- **Proxy Rotation** مع 20+ proxy نشط
- **Anti-Ban Protection** - حماية متقدمة ضد الحظر
- **Rate Limiting** لمنع الطلبات المفرطة

### 🎮 الوظائف الأساسية
- **اتصال حقيقي بـ Linbet** باستخدام ID + Password
- **عرض الرصيد الحي** للحساب
- **جلب إشارات Apple of Fortune** في الوقت الفعلي
- **عرض Round ID** لكل جولة
- **Validation Layer** للتحقق من صحة الإشارات
- **Auto-Reconnect** عند انقطاع الاتصال

### 🎨 الواجهة الأمامية
- **تصميم احترافي** مع Dark Mode
- **دعم RTL** للغة العربية
- **شبكة تفاعلية** لعرض التفاح (50 خانة)
- **تحديثات لحظية** عبر Socket.IO
- **إشعارات** عند وصول إشارات جديدة

---

## 🚀 التثبيت والتشغيل

### المتطلبات
- **Node.js** v22.13.0 أو أحدث
- **npm** أو **yarn**
- **اتصال إنترنت** مستقر

### خطوات التثبيت

1. **تثبيت التبعيات:**
```bash
npm install
```

2. **تشغيل الخادم:**
```bash
node linbet_proxy_server.js
```

3. **فتح الواجهة الأمامية:**
افتح المتصفح وانتقل إلى:
```
http://localhost:3000
```

---

## 📖 كيفية الاستخدام

### 1. تسجيل الدخول
1. أدخل **KEY** (كلمة المرور) في الحقل الأول
2. أدخل **ID** (معرف الحساب) في الحقل الثاني
3. اضغط على زر **Connect**

### 2. بدء المراقبة
- بعد نجاح الاتصال، اضغط على زر **Start** لبدء مراقبة الإشارات
- سيتم عرض الإشارات تلقائيًا على الشبكة

### 3. لعبة جديدة
- اضغط على زر **New Game** لإعادة تعيين الشبكة وبدء جولة جديدة

---

## 🛡️ الأمان والحماية

### تشفير البيانات
```javascript
// AES-256-GCM Encryption
const algorithm = 'aes-256-gcm';
const key = crypto.randomBytes(32);
const iv = crypto.randomBytes(16);
```

### JWT Authentication
```javascript
const JWT_SECRET = crypto.randomBytes(64).toString('hex');
const token = jwt.sign({ userId, sessionId }, JWT_SECRET, { expiresIn: '24h' });
```

### Proxy Rotation
- **20+ Proxy نشط** يتم اختبارها تلقائيًا
- **تبديل تلقائي** بين Proxies عند الفشل
- **اختبار دوري** لضمان عمل Proxies

### Stealth Mode
```javascript
const puppeteer = require('puppeteer-extra');
const StealthPlugin = require('puppeteer-extra-plugin-stealth');
puppeteer.use(StealthPlugin());
```

---

## 📊 البنية التقنية

### الخادم (Backend)
- **Express.js** - إطار عمل الخادم
- **Socket.IO** - اتصالات في الوقت الفعلي
- **Puppeteer** - أتمتة المتصفح
- **Crypto** - التشفير والأمان
- **JWT** - المصادقة

### الواجهة الأمامية (Frontend)
- **HTML5 + CSS3 + JavaScript**
- **Socket.IO Client** - اتصالات WebSocket
- **Responsive Design** - متوافق مع جميع الأجهزة

---

## 🔧 الإعدادات المتقدمة

### تغيير المنفذ (Port)
```javascript
const PORT = process.env.PORT || 3000;
```

### تعديل Proxy List
```bash
# تحرير ملف proxy_list.txt
nano /home/ubuntu/proxy_list.txt
```

### تعطيل Proxy
```javascript
// في linbet_proxy_server.js
const proxyAddress = null; // تعطيل Proxy
```

---

## 📝 سجلات (Logs)

### سجلات الخادم
```
🚀 Initializing Enhanced Linbet Manager with Proxy Support...
✅ Loaded 20 working proxies
🔗 New connection: [socket-id]
🔐 Authentication attempt from [socket-id]
✅ User authenticated: [user-id]
📡 Real signal processed: [round-id]
```

### سجلات الأخطاء
```
❌ Authentication error: [error-message]
⚠️ Proxy failed: [proxy-address]
💔 Client disconnected: [socket-id]
```

---

## 🧪 الاختبار

### Health Check
```bash
curl http://localhost:3000/health
```

### الاستجابة المتوقعة:
```json
{
  "status": "healthy",
  "timestamp": 1696204800000,
  "connections": 1,
  "authenticatedUsers": 1,
  "workingProxies": 20
}
```

---

## 🐛 استكشاف الأخطاء

### المشكلة: لا يمكن الاتصال بـ Linbet
**الحل:**
- تأكد من أن Linbet غير محظور في بلدك
- جرب استخدام Proxy أو VPN
- تحقق من صحة بيانات الحساب (ID + Password)

### المشكلة: الخادم لا يعمل
**الحل:**
```bash
# تحقق من المنفذ
lsof -i :3000

# أوقف العملية
fuser -k 3000/tcp

# أعد تشغيل الخادم
node linbet_proxy_server.js
```

### المشكلة: لا تظهر الإشارات
**الحل:**
- تأكد من أنك ضغطت على زر **Start**
- تحقق من سجلات الخادم للأخطاء
- أعد تحميل الصفحة

---

## 📦 الملفات المضمنة

```
/home/ubuntu/
├── linbet_proxy_server.js          # الخادم الرئيسي مع دعم Proxy
├── apple_fortune_enhanced_frontend.html  # الواجهة الأمامية
├── proxy_list.txt                  # قائمة Proxies
├── package.json                    # تبعيات Node.js
├── README.md                       # هذا الملف
└── screenshots/                    # لقطات شاشة للاختبار
```

---

## ⚠️ تحذيرات مهمة

1. **استخدم بيانات حساب حقيقية فقط** - لا تشارك بياناتك مع أي شخص
2. **لا تستخدم التطبيق لأغراض غير قانونية**
3. **احترم شروط استخدام Linbet**
4. **استخدم VPN أو Proxy موثوق** إذا كان Linbet محظورًا في بلدك

---

## 📞 الدعم والمساعدة

إذا واجهت أي مشاكل أو كان لديك أسئلة:
1. راجع قسم **استكشاف الأخطاء** أعلاه
2. تحقق من سجلات الخادم للأخطاء
3. تأكد من أن جميع التبعيات مثبتة بشكل صحيح

---

## 📄 الترخيص

هذا المشروع للاستخدام الشخصي فقط. جميع الحقوق محفوظة.

---

## 🎯 الإصدار

**الإصدار:** 2.0.0 (Enhanced Proxy Edition)  
**تاريخ الإصدار:** 2 أكتوبر 2025  
**الحالة:** ✅ جاهز للإنتاج

---

## 🙏 شكر وتقدير

- **Puppeteer Team** - لأداة أتمتة المتصفح الرائعة
- **Socket.IO Team** - للاتصالات في الوقت الفعلي
- **Express.js Team** - لإطار عمل الخادم القوي

---

**ملاحظة:** هذا التطبيق تم تطويره بأعلى معايير الجودة والأمان. استخدمه بمسؤولية! 🚀
