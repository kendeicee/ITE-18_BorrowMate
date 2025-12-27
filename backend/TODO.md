# TODO: Update Tables - Rename Users to Borrowers, Remove role_type, Create Owners Table

## Steps to Complete

- [x] Step 1: Create migration to rename 'users' table to 'borrowers' and drop 'role_type' column.
- [x] Step 2: Create migration for new 'owners' table with appropriate attributes.
- [x] Step 3: Create migration to update 'items' table foreign key from 'owner_id' referencing 'users' to referencing 'owners'.
- [x] Step 4: Update User model to Borrower model, remove 'role_type' from fillable, adjust relationships.
- [x] Step 5: Create new Owner model with relationships.
- [x] Step 6: Run migrations to apply changes.
- [x] Step 7: Test relationships and verify no errors.
- [x] Step 8: Update remaining foreign keys to reference 'borrowers' instead of 'users'.
- [x] Step 9: Update seeders (fakers) to create 50 data for each table and update all necessary files.

# TODO: Update API for Full CRUD Operations on Borrowers and Owners

## Steps to Complete

- [x] Step 1: Rename UserController.php to BorrowerController.php.
- [x] Step 2: Update BorrowerController.php to use Borrower model, remove role_type references, and implement full CRUD (store and destroy methods).
- [x] Step 3: Create new OwnerController.php with full CRUD operations for Owner model.
- [x] Step 4: Update routes/api.php to replace 'users' with 'borrowers' and add 'owners' routes, updating use statements accordingly.
- [x] Step 5: Test the updated API endpoints to ensure CRUD operations work correctly.
