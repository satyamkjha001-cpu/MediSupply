// Purchase orders: the record of what was bought.
//
// An order is created only when a buyer accepts a quotation. It copies the agreed
// terms and never changes. Payments, invoices and delivery are not handled here.

import dbPool from '../../../config/database.js';
import { notFound } from '../../../utils/error.utils.js';
import {
    countPurchaseOrdersQuery,
    getPurchaseOrderItemsQuery,
    getPurchaseOrderQuery,
    insertPurchaseOrderItemsQuery,
    insertPurchaseOrderQuery,
    listPurchaseOrdersQuery
} from '../queries/purchase-order.queries.js';

// The number people see. It comes from the ID, so it is unique without a counter.
const withOrderNumber = (order) => ({
    ...order,
    order_number: `PO-${String(order.id).padStart(6, '0')}`
});

// Pass the transaction client that made the award, so that an award never exists
// without its order. A unique constraint allows one order per award.
export const createPurchaseOrder = async (client, awardId) => {
    const order = await client.query(insertPurchaseOrderQuery, [awardId]);
    await client.query(insertPurchaseOrderItemsQuery, [
        order.rows[0].id,
        awardId
    ]);
    return withOrderNumber(order.rows[0]);
};

export const listPurchaseOrdersService = async (
    userId,
    platformRole,
    filters = {}
) => {
    const page = Math.max(1, Number.parseInt(filters.page, 10) || 1);
    const limit = Math.min(
        100,
        Math.max(1, Number.parseInt(filters.limit, 10) || 10)
    );

    const [orders, count] = await Promise.all([
        dbPool.query(listPurchaseOrdersQuery, [
            userId,
            platformRole,
            limit,
            (page - 1) * limit
        ]),
        dbPool.query(countPurchaseOrdersQuery, [userId, platformRole])
    ]);

    const total = Number(count.rows[0].total);
    const totalPages = Math.ceil(total / limit);
    return {
        orders: orders.rows.map(withOrderNumber),
        pagination: {
            page,
            limit,
            total,
            totalPages,
            hasNextPage: page < totalPages,
            hasPreviousPage: page > 1
        }
    };
};

// Orders of other organizations answer 404, so their existence stays hidden.
export const getPurchaseOrderService = async (
    orderId,
    userId,
    platformRole
) => {
    const order = await dbPool.query(getPurchaseOrderQuery, [
        userId,
        platformRole,
        orderId
    ]);
    if (order.rows.length === 0) {
        throw notFound('Purchase order not found.');
    }
    const items = await dbPool.query(getPurchaseOrderItemsQuery, [orderId]);
    return { ...withOrderNumber(order.rows[0]), items: items.rows };
};
