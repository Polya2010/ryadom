const API_BASE = 'http://localhost:5000/api';

class Api {
    constructor() {
        this.access = localStorage.getItem('access');
        this.refresh = localStorage.getItem('refresh');
    }

    setTokens(access, refresh) {
        this.access = access;
        this.refresh = refresh;
        localStorage.setItem('access', access);
        localStorage.setItem('refresh', refresh);
    }

    clearTokens() {
        this.access = null;
        this.refresh = null;
        localStorage.removeItem('access');
        localStorage.removeItem('refresh');
    }

    async _refresh() {
        if (!this.refresh) return false;
        const res = await fetch(`${API_BASE}/auth/refresh`, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${this.refresh}` }
        });
        if (!res.ok) { this.clearTokens(); return false; }
        const data = await res.json();
        this.access = data.access;
        localStorage.setItem('access', data.access);
        return true;
    }

    async request(path, options = {}) {
        const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
        if (this.access) headers['Authorization'] = `Bearer ${this.access}`;

        let res = await fetch(`${API_BASE}${path}`, { ...options, headers });

        if (res.status === 401 && await this._refresh()) {
            headers['Authorization'] = `Bearer ${this.access}`;
            res = await fetch(`${API_BASE}${path}`, { ...options, headers });
        }
        return res;
    }

    get(path)    { return this.request(path); }
    post(path, body) {
        return this.request(path, { method: 'POST', body: JSON.stringify(body) });
    }
}

export const api = new Api();