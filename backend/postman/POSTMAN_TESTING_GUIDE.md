# 🚀 Postman Testing Guide for Candy API

## 📋 Prerequisites
- Postman installed on your computer
- Laravel server running on `http://localhost:8000`
- MySQL database `candy` with seeded data

## 🔧 Setup Instructions

### 1. Import the Collection
1. Open Postman
2. Click **Import** button
3. Select **File** tab
4. Choose `Candy_API_Collection.json` from the `postman` folder
5. Click **Import**

### 2. Set Environment Variables
1. In Postman, click the **Environment** dropdown (top right)
2. Click **Create Environment**
3. Name it "Candy API Local"
4. Add these variables:
   - `base_url`: `http://localhost:8000/api`
   - `token`: (leave empty, will be set automatically)

## 🧪 Testing Workflow

### Step 1: Authentication
1. **Register a new user**:
   - Go to `Authentication > Register User`
   - Click **Send**
   - Copy the `token` from response
   - Set the `token` variable in your environment

2. **Login with existing user**:
   - Go to `Authentication > Login User`
   - Use these test credentials:
     - ID: `OWNR0001` (Owner)
     - ID: `BRWR0001` (Borrower) 
     - ID: `BOTH0001` (Both roles)
     - Password: `password` (for all)

3. **Get current user info**:
   - Go to `Authentication > Get Current User`
   - Click **Send**

### Step 2: Test Categories
1. **Get all categories**: `Categories > Get All Categories`
2. **Create new category**: `Categories > Create Category`
3. **Update category**: `Categories > Update Category`
4. **Delete category**: `Categories > Delete Category`

### Step 3: Test Items (Owner/Both role required)
1. **Get all items**: `Items > Get All Items`
2. **Create new item**: `Items > Create Item (Owner Only)`
3. **Get specific item**: `Items > Get Item by ID`
4. **Update item**: `Items > Update Item (Owner Only)`
5. **Delete item**: `Items > Delete Item (Owner Only)`

### Step 4: Test Request Items (Borrower/Both role required)
1. **Get all requests**: `Request Items > Get All Request Items`
2. **Create request**: `Request Items > Create Request Item (Borrower Only)`
3. **Update status** (as owner): `Request Items > Update Request Item Status (Owner)`
4. **Rate item** (as borrower): `Request Items > Rate Item (Borrower)`

### Step 5: Test Other Endpoints
1. **Requested Unlisted Items**: Create requests for items not yet listed
2. **Biddings**: Place bids on items
3. **Payments**: Create payment records
4. **Messages**: Send messages between users

## 🔑 Sample Test Data

### Pre-seeded Users:
- **Owner**: `owner@carsu.edu.ph` (ID: OWNR0001)
- **Borrower**: `borrower@carsu.edu.ph` (ID: BRWR0001)  
- **Both**: `both@carsu.edu.ph` (ID: BOTH0001)
- **Password**: `password` (for all)

### Sample Categories:
- Electronics, Books, Tools, Sports, Music, Clothing

### Sample Items:
- 5 items with different categories and statuses

## 🚨 Common Issues & Solutions

### 1. "Unauthorized" Error
- **Solution**: Make sure you're logged in and the `token` variable is set
- **Check**: Authorization header should be `Bearer {{token}}`

### 2. "Forbidden" Error
- **Solution**: Check user role permissions
- **Items**: Only Owner/Both can create/update/delete
- **Requests**: Only Borrower/Both can create requests

### 3. "Validation Error"
- **Solution**: Check request body format and required fields
- **Email**: Must end with `@carsu.edu.ph`
- **Dates**: Use YYYY-MM-DD format

### 4. "Database Error"
- **Solution**: Ensure MySQL is running and database exists
- **Check**: Run `php artisan migrate:status` in terminal

## 📊 Expected Response Examples

### Successful Registration:
```json
{
  "message": "Registration successful",
  "token": "1|abc123...",
  "user": {
    "user_id": 1,
    "id_number": "2025-00001",
    "full_name": "John Doe",
    "email": "john.doe@carsu.edu.ph",
    "role_type": "Both"
  }
}
```

### Successful Item Creation:
```json
{
  "item_id": 1,
  "owner_id": 1,
  "category_id": 1,
  "item_name": "MacBook Pro 2023",
  "description": "High-performance laptop",
  "status": "Available",
  "rental_fee": "500.00",
  "deposit_fee": "1000.00",
  "duration_days": 7,
  "date_posted": "2024-01-15T10:30:00.000000Z"
}
```

## 🎯 Testing Checklist

- [ ] Server running on localhost:8000
- [ ] Collection imported successfully
- [ ] Environment variables set
- [ ] User registration works
- [ ] User login works
- [ ] Token authentication works
- [ ] All CRUD operations work
- [ ] Role-based permissions work
- [ ] Validation errors handled properly
- [ ] Error responses are JSON formatted

## 🔄 Quick Test Sequence

1. **Register** → **Login** → **Get Me**
2. **Get Categories** → **Create Category**
3. **Get Items** → **Create Item** (if Owner/Both)
4. **Create Request** (if Borrower/Both)
5. **Create Bidding** → **Create Payment**
6. **Send Message**

Happy Testing! 🎉
