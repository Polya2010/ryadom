# Рядом — платформа адресной помощи

Платформа для пациентов военного госпиталя и волонтёров.

## Быстрый старт

```bash
cd backend
python -m venv venv
source venv/bin/activate          # Windows: venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env              # отредактируйте SECRET_KEY
mkdir -p instance
python run.py