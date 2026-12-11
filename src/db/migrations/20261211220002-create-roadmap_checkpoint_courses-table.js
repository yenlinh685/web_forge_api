'use strict'

/** @type {import('sequelize-cli').Migration} */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable('roadmap_checkpoint_courses', {
            id: {
                type: Sequelize.UUID,
                primaryKey: true,
                allowNull: false,
            },
            checkpoint_id: {
                type: Sequelize.UUID,
                allowNull: false,
                references: {
                    model: 'roadmap_checkpoints',
                    key: 'id',
                },
                onDelete: 'CASCADE',
                onUpdate: 'CASCADE',
            },
            course_id: {
                type: Sequelize.UUID,
                allowNull: false,
                references: {
                    model: 'courses',
                    key: 'id',
                },
                onDelete: 'CASCADE',
                onUpdate: 'CASCADE',
            },
            sort_order: {
                type: Sequelize.INTEGER,
                allowNull: false,
                defaultValue: 0,
            },
            is_required: {
                type: Sequelize.BOOLEAN,
                allowNull: false,
                defaultValue: true,
            },
            note: {
                type: Sequelize.STRING(255),
                allowNull: true,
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

        await queryInterface.addIndex('roadmap_checkpoint_courses', ['checkpoint_id', 'course_id'], {
            unique: true,
            name: 'roadmap_checkpoint_courses_unique',
        })

        await queryInterface.addIndex('roadmap_checkpoint_courses', ['course_id'], {
            name: 'roadmap_checkpoint_courses_course_idx',
        })
    },

    async down(queryInterface) {
        await queryInterface.dropTable('roadmap_checkpoint_courses')
    },
}
