require('./autoinstall');
const { spawn, execSync } = require("child_process");
const { readFileSync, existsSync, readdirSync, unlinkSync, statSync, mkdirSync, writeFileSync } = require("fs-extra");
const http = require("http");
const axios = require("axios");
const logger = require("./utils/log");
const express = require('express');
const path = require('path');
const moment = require("moment-timezone");
const app = express();
const port = process.env.PORT || 5000;

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
//   التنظيف التلقائي عند التشغيل
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
function autoCleanup() {
    const EXT = ['.jpg', '.jpeg', '.png', '.mp3', '.mp4', '.wav', '.ogg', '.webm', '.tmp'];
    const DIRS = [
        path.join(__dirname, 'tmp'),
        path.join(__dirname, 'temp'),
        path.join(__dirname, 'modules', 'commands', 'cache', 'tmp'),
        path.join(__dirname, 'modules', 'commands', 'cache', 'image'),
        path.join(__dirname, 'modules', 'commands', 'cache', 'img'),
        path.join(__dirname, 'modules', 'commands', 'cache', 'audio'),
        path.join(__dirname, 'modules', 'commands', 'cache', 'video'),
    ];
    let deleted = 0;
    for (const dir of DIRS) {
        if (!existsSync(dir)) continue;
        try {
            for (const file of readdirSync(dir)) {
                const fp = path.join(dir, file);
                try {
                    if (statSync(fp).isFile() && EXT.includes(path.extname(file).toLowerCase())) {
                        unlinkSync(fp);
                        deleted++;
                    }
                } catch {}
            }
        } catch {}
    }
    if (deleted > 0) logger(`[تنظيف] تم حذف ${deleted} ملف مؤقت`, 'CLEAN');
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
//  التثبيت التلقائي للمكتبات
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
function autoInstall() {
    const nodemodDir = path.join(__dirname, 'nodemodules');
    const nodemodModules = path.join(nodemodDir, 'node_modules');
    if (!existsSync(nodemodDir)) mkdirSync(nodemodDir, { recursive: true });
    if (!existsSync(path.join(nodemodDir, 'package.json'))) {
        writeFileSync(path.join(nodemodDir, 'package.json'), JSON.stringify({ name: "nodemodules", version: "1.0.0", dependencies: {} }, null, 2));
    }
    if (!existsSync(nodemodModules) || readdirSync(nodemodModules).length < 5) {
        logger('[تثبيت] جاري تثبيت المكتبات الإضافية تلقائياً...', 'INSTALL');
        const pkgs = [
            'fs-extra', 'moment-timezone', 'axios', 'request',
            'jimp', 'node-fetch', 'cheerio', 'totp-generator',
            'string-similarity', 'gtts'
        ];
        try {
            execSync(`npm install --save --package-lock false ${pkgs.join(' ')}`, {
                stdio: 'inherit', cwd: nodemodDir, shell: true
            });
            logger('[تثبيت] اكتمل تثبيت المكتبات الإضافية ✅', 'INSTALL');
        } catch (e) {
            logger('[تثبيت] خطأ في التثبيت: ' + e.message, 'WARN');
        }
    }
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
//   تشغيل التنظيف والتثبيت فور بدء التشغيل
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
autoCleanup();
autoInstall();

// تنظيف تلقائي كل 6 ساعات
setInterval(autoCleanup, 6 * 60 * 60 * 1000);

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
//   نظام مكافحة الخمول (Anti-Idle)
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
function antiIdle() {
    const domain = process.env.REPLIT_DEV_DOMAIN || `localhost:${process.env.PORT || 3000}`;
    const url = `https://${domain}/`;
    axios.get(url, { timeout: 10000 }).then(() => {
        // ping OK
    }).catch(() => {
        // server might be starting, ignore
    });
}
// ping كل 4 دقائق للحفاظ على البوت نشطاً
setInterval(antiIdle, 4 * 60 * 1000);

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
//   إعداد الخادم
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
app.get('/', function (req, res) {
    res.sendFile(path.join(__dirname, '/index.html'));
});

app.get('/download/rat.zip', function (req, res) {
    const zipPath = path.join(__dirname, 'rat.zip');
    if (!existsSync(zipPath)) {
        return res.status(404).send('الملف غير موجود');
    }
    res.download(zipPath, 'rat.zip');
});

app.get('/download/bot.zip', function (req, res) {
    try {
        const AdmZip = require('adm-zip');
        const zip = new AdmZip();
        const root = __dirname;

        const skipDirs = new Set(['node_modules', '.git', 'nodemodules', '.local', '.upm', '.cache']);
        const skipFiles = new Set(['.env']);
        const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB

        function addEverything(dirPath, zipFolder) {
            let items;
            try { items = readdirSync(dirPath); } catch { return; }
            for (const item of items) {
                if (skipFiles.has(item)) continue;
                const fullPath = path.join(dirPath, item);
                const zipEntry = zipFolder ? zipFolder + '/' + item : item;
                try {
                    const stat = statSync(fullPath);
                    if (stat.isDirectory()) {
                        if (skipDirs.has(item)) continue;
                        addEverything(fullPath, zipEntry);
                    } else {
                        if (stat.size > MAX_FILE_SIZE) continue;
                        zip.addLocalFile(fullPath, zipFolder || '');
                    }
                } catch {}
            }
        }

        addEverything(root, '');

        const buffer = zip.toBuffer();
        res.setHeader('Content-Type', 'application/zip');
        res.setHeader('Content-Disposition', 'attachment; filename="alixy-bot-full.zip"');
        res.setHeader('Content-Length', buffer.length);
        res.send(buffer);
    } catch (e) {
        res.status(500).send('خطأ في إنشاء الملف: ' + e.message);
    }
});

app.listen(port);

const gio = moment.tz("Asia/Riyadh").format("HH:mm:ss || D/MM/YYYY");
const thu = moment.tz("Asia/Riyadh").format('dddd');
const days = { Sunday: 'الأحد', Monday: 'الاثنين', Tuesday: 'الثلاثاء', Wednesday: 'الأربعاء', Thursday: 'الخميس', Friday: 'الجمعة', Saturday: 'السبت' };
const dayAr = days[thu] || thu;

console.log(`\n   ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);
console.log(`         🤖  اليكسي الحربي - Hitler Bot  🤖`);
console.log(`   ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);
console.log(`   📅 اليوم: ${dayAr}   🕐 الوقت: ${gio}`);
console.log(`   🌐 الخادم: http://localhost:${port}`);
console.log(`   ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n`);

logger('المطور: اربرت ساما | اليكسي الحربي 2026', 'معلومات');

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
//   تشغيل البوت
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
function startBot(message) {
    if (message) logger(message, 'بوت');

    const child = spawn("node", ["--trace-warnings", "--async-stack-traces", "main.js"], {
        cwd: __dirname,
        stdio: "inherit",
        shell: true
    });

    child.on("close", async (codeExit) => {
        const x = String(codeExit);
        if (codeExit == 1) return startBot('إعادة تشغيل البوت...');
        else if (x.indexOf('2') == 0) {
            await new Promise(resolve => setTimeout(resolve, parseInt(x.replace('2', '')) * 1000));
            startBot('البوت يبدأ التشغيل، يرجى الانتظار...');
        } else return;
    });

    child.on("error", function (error) {
        logger("خطأ: " + JSON.stringify(error), 'خطأ');
    });
}

setTimeout(() => {
    logger('بدء تحميل الكود المصدري...', 'تحميل');
    startBot();
}, 100);
