'use strict'

/** @type {import('sequelize-cli').Migration} */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable('roadmaps', {
            id: {
                type: Sequelize.UUID,
                primaryKey: true,
                allowNull: false,
            },
            title: {
                type: Sequelize.STRING(255),
                allowNull: false,
            },
            slug: {
                type: Sequelize.STRING(255),
                allowNull: false,
                unique: true,
            },
            subtitle: {
                type: Sequelize.STRING(255),
                allowNull: true,
            },
            description: {
                type: Sequelize.TEXT,
                allowNull: true,
            },
            icon_name: {
                type: Sequelize.STRING(64),
                allowNull: true,
            },
            accent_color: {
                type: Sequelize.STRING(32),
                allowNull: true,
            },
            estimated_duration: {
                type: Sequelize.STRING(100),
                allowNull: true,
            },
            status: {
                type: Sequelize.ENUM('DRAFT', 'PUBLISHED', 'ARCHIVED'),
                allowNull: false,
                defaultValue: 'PUBLISHED',
            },
            sort_order: {
                type: Sequelize.INTEGER,
                allowNull: false,
                defaultValue: 0,
            },
            created_by: {
                type: Sequelize.UUID,
                allowNull: true,
                references: {
                    model: 'users',
                    key: 'id',
                },
                onDelete: 'SET NULL',
                onUpdate: 'CASCADE',
            },
            created_at: {
                type: Sequelize.DATE,
                allowNull: false,
                defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
            },
            updated_at: {
                type: Sequelize.DATE,
                allowNull: false,
                defaultValue: Sequelize.literal('CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP'),
            },
        })

        await queryInterface.addIndex('roadmaps', ['status', 'sort_order'], {
            name: 'roadmaps_status_sort_order_idx',
        })
    },

    async down(queryInterface) {
        await queryInterface.dropTable('roadmaps')
    },
}
