import { api } from './api.js';

export async function renderLeaderboard(app) {
    const [topRes, achRes] = await Promise.all([
        api.get('/leaderboard'),
        api.get('/leaderboard/achievements')
    ]);
    const top = await topRes.json();
    const achs = await achRes.json();

    app.innerHTML = `
        <div class="container">
            <h1>Рейтинг волонтёров</h1>
            <div class="leaderboard">
                ${top.map((u, i) => `
                    <div class="lb-row">
                        <span class="lb-rank">#${i + 1}</span>
                        <span class="lb-name">${u.name}</span>
                        <span class="lb-level">${u.level}</span>
                        <span class="lb-xp">${u.xp} XP</span>
                    </div>`).join('')}
            </div>

            <h2 style="margin-top:3rem">Мои ачивки</h2>
            <div class="achievements">
                ${achs.map(a => `
                    <div class="achievement ${a.earned ? 'earned' : ''}">
                        <div class="ach-icon">🏆</div>
                        <div class="ach-title">${a.title}</div>
                        <div class="ach-desc">${a.description}</div>
                    </div>`).join('')}
            </div>
        </div>`;
}