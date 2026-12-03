const Address = require('../models/Address');
const ApiError = require('../utils/ApiError');
const { sendSuccess } = require('../utils/response');

/*
 * Every query includes { user: req.user._id }, so people only ever see and
 * change their own addresses. (In the old API anyone could read or delete any address.)
 */

async function list(req, res) {
  const addresses = await Address.find({ user: req.user._id }).sort({ createdAt: -1 });
  sendSuccess(res, { message: 'My addresses', data: addresses });
}

async function getById(req, res) {
  sendSuccess(res, { message: 'Address', data: await findOwn(req) });
}

async function create(req, res) {
  const address = await Address.create({ ...req.valid.body, user: req.user._id });
  sendSuccess(res, { status: 201, message: 'Address added', data: address });
}

async function update(req, res) {
  const address = await findOwn(req);
  Object.assign(address, req.valid.body);
  await address.save();
  sendSuccess(res, { message: 'Address updated', data: address });
}

async function remove(req, res) {
  const address = await findOwn(req);
  await address.deleteOne();
  sendSuccess(res, { message: 'Address deleted', data: { _id: address._id } });
}

async function findOwn(req) {
  const address = await Address.findOne({ _id: req.valid.params.id, user: req.user._id });
  if (!address) throw ApiError.notFound('Address not found');
  return address;
}

module.exports = { list, getById, create, update, remove };
