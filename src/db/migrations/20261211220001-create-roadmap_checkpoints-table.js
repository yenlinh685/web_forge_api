'use strict'

/** @type {import('sequelize-cli').Migration} */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable('roadmap_checkpoints', {
            id: {
                type: Sequelize.UUID,
                primaryKey: true,
                allowNull: false,
            },
            roadmap_id: {
                type: Sequelize.UUID,
                allowNull: false,
                references: {
                    model: 'roadmaps',
                    key: 'id',
                },
                onDelete: 'CASCADE',
                onUpdate: 'CASCADE',
            },
            title: {
                type: Sequelize.STRING(255),
                allowNull: false,
            },
            summary: {
                type: Sequelize.STRING(500),
                allowNull: true,
            },
            detail: {
                type: Sequelize.TEXT('long'),
                allowNull: true,
            },
            phase_label: {
                type: Sequelize.STRING(100),
                allowNull: true,
            },
            level: {
                type: Sequelize.ENUM('BEGINNER', 'INTERMEDIATE', 'ADVANCED'),
                allowNull: false,
                defaultValue: 'BEGINNER',
            },
            node_type: {
                type: Sequelize.ENUM('CORE', 'MILESTONE', 'PROJECT', 'CAPSTONE'),
                allowNull: false,
                defaultValue: 'CORE',
            },
            estimated_hours: {
                type: Sequelize.INTEGER,
                allowNull: true,
            },
            resources: {
                type: Sequelize.JSON,
                allowNull: true,
            },
            sort_order: {
                type: Sequelize.INTEGER,
                allowNull: false,
                defaultValue: 0,
            },
            is_optional: {
                type: Sequelize.BOOLEAN,
                allowNull: false,
                defaultValue: false,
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

        await queryInterface.addIndex('roadmap_checkpoints', ['roadmap_id', 'sort_order'], {
            name: 'roadmap_checkpoints_roadmap_sort_idx',
        })
    },

    async down(queryInterface) {
        await queryInterface.dropTable('roadmap_checkpoints')
    },
}
