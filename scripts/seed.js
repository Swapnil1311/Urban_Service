/**
 * Fills the database with the starting catalog and an admin account.
 *
 *   npm run seed        → categories, sub-categories, service types, admin
 *   npm run seed:demo   → the above + a demo provider, a demo customer and sample services
 *
 * Safe to run more than once: existing records are kept (upsert by name / email).
 */
const config = require('../src/config/env');
const { connectDB, disconnectDB } = require('../src/config/db');
const { User, Category, SubCategory, ServiceType, Service } = require('../src/models');
const { ROLES } = require('../src/constants');

const CATALOG = {
  Plumbing: ['Tap & Mixer Repair', 'Leakage Fixing', 'Bathroom Fitting'],
  Electrical: ['Wiring', 'Fan & Light Installation', 'Switchboard Repair'],
  Cleaning: ['Full Home Cleaning', 'Kitchen Cleaning', 'Sofa & Carpet Cleaning'],
  'Salon & Beauty': ['Haircut', 'Facial', 'Bridal Makeup'],
  'Appliance Repair': ['AC Service', 'Washing Machine Repair', 'Refrigerator Repair'],
  'Car Care': ['Car Wash', 'Car Servicing'],
  'IT Support': ['Laptop Repair', 'Wi-Fi Setup'],
  'Events & Weddings': ['Decoration', 'Photography'],
};

const TYPES = ['Home Visit', 'At Shop', 'Online'];

const DEMO_PASSWORD = 'Demo@12345';

async function upsertByName(Model, filter) {
  return Model.findOneAndUpdate(filter, { $setOnInsert: filter }, { upsert: true, new: true });
}

/** Creates the account only if the email is free. Uses save() so the password is hashed. */
async function ensureUser({ name, email, phone, password, role }) {
  const existing = await User.findOne({ email });
  if (existing) return { user: existing, created: false };
  const user = await new User({ name, email, phone, password, role }).save();
  return { user, created: true };
}

async function seedCatalog() {
  const categories = {};
  const subCategories = {};
  for (const [categoryName, subs] of Object.entries(CATALOG)) {
    const category = await upsertByName(Category, { name: categoryName });
    categories[categoryName] = category;
    for (const subName of subs) {
      subCategories[subName] = await upsertByName(SubCategory, {
        name: subName,
        category: category._id,
      });
    }
  }
  const types = {};
  for (const typeName of TYPES)
    types[typeName] = await upsertByName(ServiceType, { name: typeName });
  console.log(
    `Catalog ready: ${Object.keys(categories).length} categories, ${Object.keys(subCategories).length} sub-categories, ${TYPES.length} types`,
  );
  return { categories, subCategories, types };
}

async function seedAdmin() {
  const password = process.env.SEED_ADMIN_PASSWORD;
  if (!password) {
    console.log('Skipping admin: set SEED_ADMIN_PASSWORD in .env to create one.');
    return;
  }
  const { user, created } = await ensureUser({
    name: process.env.SEED_ADMIN_NAME || 'Admin',
    email: (process.env.SEED_ADMIN_EMAIL || 'admin@urbanservices.local').toLowerCase(),
    phone: process.env.SEED_ADMIN_PHONE || '9000000000',
    password,
    role: ROLES.ADMIN,
  });
  console.log(created ? `Admin created: ${user.email}` : `Admin already exists: ${user.email}`);
}

async function seedDemo({ categories, subCategories, types }) {
  const { user: provider } = await ensureUser({
    name: 'Ravi Patel (demo provider)',
    email: 'provider@demo.local',
    phone: '9111111111',
    password: DEMO_PASSWORD,
    role: ROLES.PROVIDER,
  });
  await ensureUser({
    name: 'Asha Shah (demo customer)',
    email: 'customer@demo.local',
    phone: '9222222222',
    password: DEMO_PASSWORD,
    role: ROLES.CUSTOMER,
  });

  const samples = [
    ['Kitchen sink leakage repair', 'Plumbing', 'Leakage Fixing', 399],
    ['Ceiling fan installation', 'Electrical', 'Fan & Light Installation', 249],
    ['2 BHK deep cleaning', 'Cleaning', 'Full Home Cleaning', 2499],
    ['Split AC service', 'Appliance Repair', 'AC Service', 599],
  ];
  for (const [name, category, sub, price] of samples) {
    await Service.findOneAndUpdate(
      { name, provider: provider._id },
      {
        $setOnInsert: {
          name,
          description: `Demo listing: ${name.toLowerCase()}.`,
          category: categories[category]._id,
          subCategory: subCategories[sub]._id,
          type: types['Home Visit']._id,
          price,
          area: 'Navrangpura',
          city: 'Ahmedabad',
          state: 'Gujarat',
          provider: provider._id,
        },
      },
      { upsert: true },
    );
  }
  console.log(
    `Demo data ready. Log in as provider@demo.local or customer@demo.local, password: ${DEMO_PASSWORD}`,
  );
}

async function main() {
  await connectDB(config.mongoUri);
  const catalog = await seedCatalog();
  await seedAdmin();
  if (process.argv.includes('--demo')) await seedDemo(catalog);
}

main()
  .catch((error) => {
    console.error('Seeding failed:', error);
    process.exitCode = 1;
  })
  .finally(disconnectDB);
