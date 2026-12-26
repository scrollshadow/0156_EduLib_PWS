'use strict';

module.exports = (sequelize, DataTypes) => {
  const BookCategory = sequelize.define(
    'BookCategory',
    {
      book_id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        allowNull: false,
      },
      category_id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        allowNull: false,
      },
    },
    {
      tableName: 'book_categories',
      timestamps: false,
    }
  );

  return BookCategory;
};
