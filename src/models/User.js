'use strict';

module.exports = (sequelize, DataTypes) => {
  const User = sequelize.define(
    'User',
    {
      id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },
      name: {
        type: DataTypes.STRING(100),
        allowNull: false,
      },
      email: {
        type: DataTypes.STRING(150),
        allowNull: false,
        unique: true,
        set(val) {
          this.setDataValue('email', typeof val === 'string' ? val.trim().toLowerCase() : val);
        },
      },
      password_hash: {
        type: DataTypes.STRING(255),
        allowNull: false,
      },
      role: {
        type: DataTypes.ENUM('admin', 'pustakawan', 'anggota'),
        allowNull: false,
        defaultValue: 'anggota',
      },
      member_code: {
        type: DataTypes.STRING(30),
        allowNull: false,
        unique: true,
      },
      is_active: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      },
    },
    {
      tableName: 'users',
      timestamps: true,
      createdAt: 'created_at',
      updatedAt: 'updated_at',
      defaultScope: {
        attributes: { exclude: ['password_hash'] },
      },
      scopes: {
        withPassword: {
          attributes: {},
        },
      },
    }
  );

  User.prototype.toSafeObject = function toSafeObject() {
    const obj = this.get({ plain: true });
    delete obj.password_hash;
    return obj;
  };

  User.associate = (models) => {
    User.hasMany(models.RefreshToken, {
      foreignKey: 'user_id',
      as: 'refreshTokens',
      onDelete: 'CASCADE',
    });
    User.hasMany(models.Loan, {
      foreignKey: 'user_id',
      as: 'loans',
      onDelete: 'RESTRICT',
    });
    User.hasMany(models.Review, {
      foreignKey: 'user_id',
      as: 'reviews',
      onDelete: 'CASCADE',
    });
  };

  return User;
};
