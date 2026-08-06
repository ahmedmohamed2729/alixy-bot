const fs = require('fs-extra');
const path = require('path');

const HITLER_PATH = path.join(__dirname, 'cache', 'data', 'hitler.json');

function readHitler() {
    try {
        if (!fs.existsSync(HITLER_PATH)) return {};
        return JSON.parse(fs.readFileSync(HITLER_PATH, 'utf8'));
    } catch { return {}; }
}

function writeHitler(data) {
    try {
        fs.ensureDirSync(path.dirname(HITLER_PATH));
        fs.writeFileSync(HITLER_PATH, JSON.stringify(data, null, 2), 'utf8');
    } catch {}
}

const NICK_TEXT = `𝑪𝒉𝒓𝒐𝒍𝒍𝒐 𝑳𝒖𝒄𝒊𝒍𝒇𝒆𝒓 𝑯𝒊𝒕𝒍𝒆𝒓 ☠︎︎`;

async function startKaniat(api, threadID) {
    if (!global.moduleData) global.moduleData = {};
    if (!global.moduleData.kaniatIntervals) global.moduleData.kaniatIntervals = {};
    if (global.moduleData.kaniatIntervals[threadID]) {
        clearInterval(global.moduleData.kaniatIntervals[threadID]);
    }

    const doChange = async () => {
        try {
            const info = await api.getThreadInfo(threadID);
            const members = info.participantIDs || [];
            const botID = api.getCurrentUserID();
            for (const uid of members) {
                if (String(uid) === String(botID)) continue;
                try {
                    await api.changeNickname(NICK_TEXT, threadID, uid);
                } catch {}
                await new Promise(r => setTimeout(r, 800));
            }
        } catch {}
    };

    doChange();
    const interval = setInterval(doChange, 30000);
    global.moduleData.kaniatIntervals[threadID] = interval;
}

module.exports.config = {
    name: "كنيات",
    aliases: ["kaniat", "nicknames"],
    version: "1.0.0",
    hasPermssion: 3,
    credits: "Hitler System",
    description: "يغير كنية جميع أعضاء الكروب تلقائياً ويستمر بعد إعادة التشغيل",
    commandCategory: "النظام",
    usages: "كنيات | كنيات توقف",
    cooldowns: 0
};

module.exports.onLoad = function ({ api }) {
    if (!global.moduleData) global.moduleData = {};
    if (!global.moduleData.kaniatIntervals) global.moduleData.kaniatIntervals = {};
    const data = readHitler();
    if (!data.kaniat) return;
    for (const threadID of Object.keys(data.kaniat)) {
        startKaniat(api, threadID);
        console.log(`[كنيات] تم استعادة كنيات في: ${threadID}`);
    }
};

module.exports.run = async function ({ api, event, args }) {
    const { threadID, messageID } = event;

    if (!global.moduleData) global.moduleData = {};
    if (!global.moduleData.kaniatIntervals) global.moduleData.kaniatIntervals = {};

    if (args[0] === 'توقف') {
        if (global.moduleData.kaniatIntervals[threadID]) {
            clearInterval(global.moduleData.kaniatIntervals[threadID]);
            delete global.moduleData.kaniatIntervals[threadID];
        }
        const data = readHitler();
        if (data.kaniat) delete data.kaniat[threadID];
        writeHitler(data);
        return api.sendMessage('🛑 تم إيقاف كنيات في هذا الكروب', threadID, messageID);
    }

    const data = readHitler();
    if (!data.kaniat) data.kaniat = {};
    data.kaniat[threadID] = true;
    writeHitler(data);

    startKaniat(api, threadID);
    api.sendMessage('✅ تم تفعيل كنيات! سيتم تغيير كنية الأعضاء تلقائياً\nللإيقاف: كنيات توقف', threadID, messageID);
};
