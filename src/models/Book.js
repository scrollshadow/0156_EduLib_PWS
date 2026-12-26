'use strict';

module.exports = (sequelize, DataTypes) => {
  const Book = sequelize.define(
    'Book',
    {
      id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },
      isbn: {
        type: DataTypes.STRING(20),
        allowNull: false,
        unique: true,
      },
      title: {
        type: DataTypes.STRING(255),
        allowNull: false,
      },
      author_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      publisher: {
        type: DataTypes.STRING(150),
        allowNull: true,
      },
      published_year: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      total_copies: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 1,
      },
      available_copies: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 1,
      },
      shelf_location: {
        type: DataTypes.STRING(50),
        allowNull: true,
      },
      cover_url: {
        type: DataTypes.STRING(500),
        allowNull: true,
      },
    },
    {
      tableName: 'books',
      timestamps: true,
      createdAt: 'created_at',
      updatedAt: 'updated_at',
    }
  );

  Book.associate = (models) => {
    Book.belongsTo(models.Author, {
      foreignKey: 'author_id',
      as: 'author',
    });
    Book.belongsToMany(models.Category, {
      through: models.BookCategory,
      foreignKey: 'book_id',
      otherKey: 'category_id',
      as: 'categories',
    });
    Book.hasMany(models.Loan, {
      foreignKey: 'book_id',
      as: 'loans',
      onDelete: 'RESTRICT',
    });
    Book.hasMany(models.Review, {
      foreignKey: 'book_id',
      as: 'reviews',
      onDelete: 'CASCADE',
    });
  };

  return Book;
};
