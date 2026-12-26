'use strict';

module.exports = (sequelize, DataTypes) => {
  const Author = sequelize.define(
    'Author',
    {
      id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },
      name: {
        type: DataTypes.STRING(150),
        allowNull: false,
      },
      biography: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      nationality: {
        type: DataTypes.STRING(80),
        allowNull: true,
      },
    },
    {
      tableName: 'authors',
      timestamps: true,
      createdAt: 'created_at',
      updatedAt: 'updated_at',
    }
  );

  Author.associate = (models) => {
    Author.hasMany(models.Book, {
      foreignKey: 'author_id',
      as: 'books',
      onDelete: 'RESTRICT',
    });
  };

  return Author;
};
