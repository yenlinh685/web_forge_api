'use strict'

/** @type {import('sequelize-cli').Migration} */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.sequelize.transaction(async (transaction) => {
            await queryInterface.addColumn(
                'comments',
                'commentable_type',
                {
                    type: Sequelize.ENUM('LESSON', 'BLOG'),
                    allowNull: true,
                    after: 'parent_id',
                },
                { transaction },
            )

            await queryInterface.addColumn(
                'comments',
                'commentable_id',
                {
                    type: Sequelize.UUID,
                    allowNull: true,
                    after: 'commentable_type',
                },
                { transaction },
            )

            await queryInterface.sequelize.query(
                `UPDATE comments SET commentable_type = 'LESSON', commentable_id = lesson_id WHERE lesson_id IS NOT NULL`,
                { transaction },
            )

            await queryInterface.changeColumn(
                'comments',
                'commentable_type',
                {
                    type: Sequelize.ENUM('LESSON', 'BLOG'),
                    allowNull: false,
                },
                { transaction },
            )

            await queryInterface.changeColumn(
                'comments',
                'commentable_id',
                {
                    type: Sequelize.UUID,
                    allowNull: false,
                },
                { transaction },
            )

            await queryInterface.addIndex('comments', ['commentable_type', 'commentable_id', 'parent_id', 'id'], {
                name: 'comments_commentable_parent_id_idx',
                transaction,
            })

            const foreignKeys = await queryInterface.getForeignKeyReferencesForTable('comments', { transaction })
            for (const fk of foreignKeys) {
                if (fk.columnName === 'lesson_id' && fk.constraintName) {
                    await queryInterface.removeConstraint('comments', fk.constraintName, { transaction })
                }
            }

            const indexes = await queryInterface.showIndex('comments', { transaction })
            if (indexes.some((idx) => idx.name === 'comments_lesson_parent_id_idx')) {
                await queryInterface.removeIndex('comments', 'comments_lesson_parent_id_idx', { transaction })
            }

            await queryInterface.removeColumn('comments', 'lesson_id', { transaction })
        })
    },

    async down(queryInterface, Sequelize) {
        await queryInterface.sequelize.transaction(async (transaction) => {
            await queryInterface.addColumn(
                'comments',
                'lesson_id',
                {
                    type: Sequelize.UUID,
                    allowNull: true,
                    after: 'id',
                },
                { transaction },
            )

            await queryInterface.sequelize.query(`DELETE FROM comments WHERE commentable_type <> 'LESSON'`, {
                transaction,
            })

            await queryInterface.sequelize.query(
                `UPDATE comments SET lesson_id = commentable_id WHERE commentable_type = 'LESSON'`,
                { transaction },
            )

            await queryInterface.changeColumn(
                'comments',
                'lesson_id',
                {
                    type: Sequelize.UUID,
                    allowNull: false,
                },
                { transaction },
            )

            await queryInterface.addConstraint('comments', {
                fields: ['lesson_id'],
                type: 'foreign key',
                name: 'comments_lesson_id_fk',
                references: {
                    table: 'lessons',
                    field: 'id',
                },
                onDelete: 'CASCADE',
                onUpdate: 'CASCADE',
                transaction,
            })

            await queryInterface.addIndex('comments', ['lesson_id', 'parent_id', 'id'], {
                name: 'comments_lesson_parent_id_idx',
                transaction,
            })

            const indexes = await queryInterface.showIndex('comments', { transaction })
            if (indexes.some((idx) => idx.name === 'comments_commentable_parent_id_idx')) {
                await queryInterface.removeIndex('comments', 'comments_commentable_parent_id_idx', { transaction })
            }

            await queryInterface.removeColumn('comments', 'commentable_id', { transaction })
            await queryInterface.removeColumn('comments', 'commentable_type', { transaction })
        })
    },
}
