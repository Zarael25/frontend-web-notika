process.env.NOTIKA_LAB = '1';
process.env.NOTIKA_API_URL = 'http://127.0.0.1:14017/api/v1';
process.env.NOTIKA_WEB_ORIGIN = 'http://localhost:3016';
process.argv.splice(2, process.argv.length, 'dev', '--hostname', '127.0.0.1', '--port', '3016');
void import('next/dist/bin/next');
