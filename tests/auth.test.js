jest.mock('../src/models/User');

const request = require('supertest');
const app     = require('../src/app');
const User    = require('../src/models/User');
const bcrypt  = require('bcryptjs');

process.env.JWT_SECRET          = 'test-secret';
process.env.REGISTRATION_SECRET = 'reg-secret';

afterEach(() => jest.clearAllMocks());

// post /auth/login

describe('POST /auth/login', () => {
  it('returns 400 when email is missing', async () => {
    const res = await request(app).post('/auth/login').send({ password: 'pass123' });
    expect(res.statusCode).toBe(400);
  });


  it('returns 400 when password is missing', async () => {
    const res = await request(app).post('/auth/login').send({ email: 'user@test.com' });
    expect(res.statusCode).toBe(400);
  });

  it('returns 401 when user does not exist', async () => {
    User.findOne.mockResolvedValue(null);
    const res = await request(app)
      .post('/auth/login')
      .send({ email: 'nobody@test.com', password: 'pass123' });
    expect(res.statusCode).toBe(401);
    expect(res.body.message).toBe('Invalid credentials');
  });


  it('returns 401 when password is wrong', async () => {
    User.findOne.mockResolvedValue({
      _id: 'abc123',
      email: 'user@test.com',
      passwordHash: await bcrypt.hash('correctpass', 1),
    });
    const res = await request(app)
      .post('/auth/login')
      .send({ email: 'user@test.com', password: 'wrongpass' });
    expect(res.statusCode).toBe(401);
    expect(res.body.message).toBe('Invalid credentials');
  });


  it('returns 200 with token on valid credentials', async () => {
    const hash = await bcrypt.hash('pass123', 1);
    User.findOne.mockResolvedValue({ _id: 'abc123', email: 'user@test.com', passwordHash: hash });
    const res = await request(app)
      .post('/auth/login')
      .send({ email: 'user@test.com', password: 'pass123' });
    expect(res.statusCode).toBe(200);
    expect(res.body).toHaveProperty('token');
  });
});

// post /auth/register

describe('POST /auth/register', () => {
  it('returns 400 when email is missing', async () => {
    const res = await request(app)
      .post('/auth/register')
      .send({ password: 'pass123', registrationSecret: 'reg-secret' });
    expect(res.statusCode).toBe(400);
  });

  it('returns 403 when registration secret is wrong', async () => {
    const res = await request(app)
      .post('/auth/register')
      .send({ email: 'new@test.com', password: 'pass123', registrationSecret: 'wrong' });
    expect(res.statusCode).toBe(403);
    expect(res.body.message).toBe('Invalid registration secret');
  });

  
  it('returns 409 when email already exists', async () => {
    User.findOne.mockResolvedValue({ _id: 'abc123', email: 'existing@test.com' });
    const res = await request(app)
      .post('/auth/register')
      .send({ email: 'existing@test.com', password: 'pass123', registrationSecret: 'reg-secret' });
    expect(res.statusCode).toBe(409);
    expect(res.body.message).toBe('Email already registered');
  });

  it('returns 201 with token on successful registration', async () => {
    User.findOne.mockResolvedValue(null);
    User.create.mockResolvedValue({ _id: 'newid', email: 'new@test.com' });
    const res = await request(app)
      .post('/auth/register')
      .send({ email: 'new@test.com', password: 'pass123', registrationSecret: 'reg-secret' });
    expect(res.statusCode).toBe(201);
    expect(res.body).toHaveProperty('token');
  });
});
