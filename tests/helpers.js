const request = require('supertest');
const { createApp } = require('../src/app');
const { User, Category, SubCategory, ServiceType } = require('../src/models');
const { signAccessToken } = require('../src/services/token.service');

const app = createApp();
const api = () => request(app);

let counter = 0;

/** Creates an account directly in the database and returns it with a valid token. */
async function createAccount(role = 'customer', overrides = {}) {
  counter += 1;
  const user = await new User({
    name: `Test ${role} ${counter}`,
    email: `${role}${counter}@test.local`,
    phone: String(9000000000 + counter),
    password: 'Passw0rd!',
    role,
    ...overrides,
  }).save();
  return {
    user,
    token: signAccessToken(user),
    auth: { Authorization: `Bearer ${signAccessToken(user)}` },
  };
}

/** A category with one sub-category and one service type, ready for services. */
async function createCatalog() {
  const category = await Category.create({ name: `Plumbing ${++counter}` });
  const subCategory = await SubCategory.create({ name: 'Leakage Fixing', category: category._id });
  const type = await ServiceType.create({ name: `Home Visit ${counter}` });
  return { category, subCategory, type };
}

function serviceBody(catalog, overrides = {}) {
  return {
    name: 'Kitchen sink repair',
    category: String(catalog.category._id),
    subCategory: String(catalog.subCategory._id),
    type: String(catalog.type._id),
    price: 499,
    city: 'Ahmedabad',
    state: 'Gujarat',
    ...overrides,
  };
}

module.exports = { api, app, createAccount, createCatalog, serviceBody };
