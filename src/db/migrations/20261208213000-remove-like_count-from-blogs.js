'use strict'

/** @type {import('sequelize-cli').Migration} */
module.exports = {
    async up(queryInterface) {
        const table = await queryInterface.describeTable('blogs')
        if (table.like_count) {
            await queryInterface.removeColumn('blogs', 'like_count')
        }
    },

    async down(queryInterface, Sequelize) {
        const table = await queryInterface.describeTable('blogs')
        if (!table.like_count) {
            await queryInterface.addColumn('blogs', 'like_count', {
                type: Sequelize.INTEGER.UNSIGNED,
                allowNull: false,
                defaultValue: 0,
                after: 'content',
            })
        }
    },
}
