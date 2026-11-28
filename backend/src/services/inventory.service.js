const db = require('../config/db');

/**
 * Inserts an immutable audit record into inventory_movement_history.
 * Must be executed within an active database connection or transaction.
 */
async function logInventoryMovement(
  conn,
  {
    movementType,
    referenceType,
    referenceId = null,
    franchiseId,
    productModelId,
    quantityChange,
    balanceAfter,
    notes = null,
  }
) {
  const queryExecutor = conn || db;
  await queryExecutor.query(
    `INSERT INTO inventory_movement_history (
      movement_type,
      reference_type,
      referenceId,
      franchise_id,
      product_model_id,
      quantity_change,
      balance_after,
      notes
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`.replace('referenceId', 'reference_id'),
    [
      movementType,
      referenceType,
      referenceId,
      franchiseId,
      productModelId,
      Number(quantityChange),
      Number(balanceAfter),
      notes,
    ]
  );
}

module.exports = {
  logInventoryMovement,
};
