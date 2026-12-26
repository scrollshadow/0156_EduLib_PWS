'use strict';

const { Sequelize } = require('sequelize');
const pg = require('pg');
// Require pg-hstore eksplisit agar Node File Trace Vercel ikut menyertakannya di bundle serverless.
require('pg-hstore');
const dbConfig = require('../config/database');

const env = process.env.NODE_ENV || 'development';
const config = { ...dbConfig[env] };
const isPostgres = (config.dialect || 'postgres') === 'postgres';

if (isPostgres) {
  // dialectModule eksplisit agar bundler Vercel ikut menyertakan driver `pg`.
  config.dialectModule = pg;
}

let sequelize;
if (config.use_env_variable) {
  const url = process.env[config.use_env_variable];
  if (!url) {
    throw new Error(`Variabel ${config.use_env_variable} (DATABASE_URL/POSTGRES_URL) belum diset`);
  }
  sequelize = new Sequelize(url, config);
} else {
  sequelize = new Sequelize(config.database, config.username, config.password, config);
}

/**
 * Model didaftarkan secara eksplisit (bukan fs.readdirSync) supaya
 * tracer file Vercel dapat mendeteksi seluruh file model ketika bundling.
 */
const modelDefiners = [
  require('./User'),
  require('./RefreshToken'),
  require('./Author'),
  require('./Category'),
  require('./Book'),
  require('./BookCategory'),
  require('./Loan'),
  require('./Review'),
];

const db = {};
modelDefiners.forEach((define) => {
  const model = define(sequelize, Sequelize.DataTypes);
  db[model.name] = model;
});

Object.values(db).forEach((model) => {
  if (typeof model.associate === 'function') model.associate(db);
});

db.sequelize = sequelize;
db.Sequelize = Sequelize;
db.isPostgres = isPostgres;

module.exports = db;
