const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');

// 确保数据库目录存在
const dbDir = path.dirname(process.env.DB_PATH || './database/care_system.db');
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

const dbPath = process.env.DB_PATH || './database/care_system.db';
const db = new sqlite3.Database(dbPath);

// 初始化数据库表
const initDatabase = () => {
  const initSql = fs.readFileSync(path.join(__dirname, 'init.sql'), 'utf8');
  
  db.serialize(() => {
    // 执行初始化SQL
    const statements = initSql.split(';').filter(stmt => stmt.trim());
    statements.forEach(statement => {
      db.run(statement + ';', (err) => {
        if (err && !err.message.includes('already exists')) {
          console.error('执行SQL语句出错:', err.message);
        }
      });
    });
    
    console.log('数据库初始化完成');
  });
};

// 通用查询方法
const query = (sql, params = []) => {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => {
      if (err) {
        reject(err);
      } else {
        resolve(rows);
      }
    });
  });
};

// 执行单个查询（返回一行）
const get = (sql, params = []) => {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => {
      if (err) {
        reject(err);
      } else {
        resolve(row);
      }
    });
  });
};

// 执行插入/更新/删除操作
const run = (sql, params = []) => {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function(err) {
      if (err) {
        reject(err);
      } else {
        resolve({ id: this.lastID, changes: this.changes });
      }
    });
  });
};

module.exports = {
  db,
  initDatabase,
  query,
  get,
  run
};
