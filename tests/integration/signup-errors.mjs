import assert from 'node:assert/strict'
import { signupErrorMessage } from '../../frontend/src/features/auth/auth-errors.ts'

const smtp = signupErrorMessage({code:'email_address_not_authorized'})
assert.match(smtp,/pengiriman email/)
assert.doesNotMatch(smtp,/Periksa email dan kata sandi/)
assert.match(signupErrorMessage({code:'over_email_send_rate_limit',status:429}),/Batas pengiriman email/)
assert.match(signupErrorMessage({code:'email_address_invalid'}),/Periksa penulisannya/)
assert.match(signupErrorMessage({code:'signup_disabled'}),/dinonaktifkan/)
assert.match(signupErrorMessage({code:'weak_password',message:'Password should contain at least one uppercase character.'}),/uppercase/)
assert.match(signupErrorMessage({code:'user_already_exists'}),/sudah terdaftar/)
assert.match(signupErrorMessage({status:500,message:'internal secret'}),/gangguan/)
assert.doesNotMatch(signupErrorMessage({message:'internal secret'}),/internal secret/)
assert.match(signupErrorMessage({name:'AuthRetryableFetchError'}),/Koneksi/)
console.log('Signup errors verified: SMTP, rate limits, validation, existing account, service failure, network.')
