USE jaykisan;
INSERT IGNORE INTO roles(id, role_name) VALUES (1,'Super Admin'),(2,'Company Admin'),(3,'Franchise Owner'),(4,'Franchise Operator');
INSERT IGNORE INTO franchises(id,franchise_name,city,address,mobile,status) VALUES
(1,'JayKisan Pune','Pune','Pune Maharashtra','9999999999','Active'),
(2,'JayKisan Nashik','Nashik','Nashik Maharashtra','8888888888','Active');
INSERT INTO users(id,name,mobile,email,password,role_id,franchise_id,status) VALUES
(1,'Super Admin','9999999999','admin@jaykisan.com','$2b$10$kx4fPQVNcM7u1IBkS0jgSebNtGSRxSp5GFLDhFoe3755mKuiVjt02',1,NULL,'Active'),
(2,'Pune Franchise Owner','7777777777','pune@jaykisan.com','$2b$10$kx4fPQVNcM7u1IBkS0jgSebNtGSRxSp5GFLDhFoe3755mKuiVjt02',3,1,'Active'),
(3,'Nashik Franchise Owner','6666666666','nashik@jaykisan.com','$2b$10$kx4fPQVNcM7u1IBkS0jgSebNtGSRxSp5GFLDhFoe3755mKuiVjt02',3,2,'Active')
ON DUPLICATE KEY UPDATE password=VALUES(password), role_id=VALUES(role_id), franchise_id=VALUES(franchise_id), status=VALUES(status);
INSERT IGNORE INTO products(id,product_name,category) VALUES (1,'Nagar','Sheti'),(2,'Tifan','Sheti');
INSERT IGNORE INTO product_models(id,product_id,model_name,size,mrp,selling_price) VALUES
(1,1,'Nagar 6 Inch','6 inch',1000,900),
(2,1,'Nagar 10 Inch','10 inch',1500,1350),
(3,1,'Nagar 20 Inch','20 inch',2500,2300),
(4,2,'Tifan Model A','Standard',4000,3600),
(5,2,'Tifan Model B','Heavy',5500,5000);
INSERT INTO inventory(franchise_id,product_model_id,quantity) VALUES
(1,1,10),(1,2,8),(1,4,5),(2,3,7),(2,5,4)
ON DUPLICATE KEY UPDATE quantity=VALUES(quantity);
INSERT INTO company_inventory(product_model_id, quantity)
SELECT pm.id, COALESCE(SUM(i.quantity), 0)
FROM product_models pm
LEFT JOIN inventory i ON i.product_model_id = pm.id
GROUP BY pm.id
ON DUPLICATE KEY UPDATE quantity=VALUES(quantity);
