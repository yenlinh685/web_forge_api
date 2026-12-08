'use strict'

/** @type {import('sequelize-cli').Migration} */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable('comment_attachments', {
            id: {
                type: Sequelize.UUID,
                primaryKey: true,
                allowNull: false,
            },
            comment_id: {
                type: Sequelize.UUID,
                allowNull: false,
                references: {
                    model: 'comments',
                    key: 'id',
                },
                onDelete: 'CASCADE',
                onUpdate: 'CASCADE',
            },
            file_path: {
                type: Sequelize.STRING(500),
                allowNull: false,
            },
            file_name: {
                type: Sequelize.STRING(255),
                allowNull: true,
                defaultValue: null,
            },
            mime_type: {
                type: Sequelize.STRING(100),
                allowNull: true,
                defaultValue: null,
            },
            file_size: {
                type: Sequelize.INTEGER.UNSIGNED,
                allowNull: true,
                defaultValue: null,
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

        await queryInterface.addIndex('comment_attachments', ['comment_id'], {
            name: 'comment_attachments_comment_id_idx',
        })
    },

    async down(queryInterface) {
        await queryInterface.dropTable('comment_attachments')
    },
}
