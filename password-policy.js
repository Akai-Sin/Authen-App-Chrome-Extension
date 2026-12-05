/** Policy for NEW vault passwords. Legacy passwords continue to unlock. */
const weak=new Set([
 'password1234','password123456','password12345','password123','123456789012',
 '123456789123','qwerty123456','qwertyuiop12','qwerty123456',
 'iloveyou1234','admin12345678','letmein123456','111111111111',
 '000000000000','aaaaaaaaaaaa','passwordpassword','matkhau123456',
 'authenapp123','authenapp1234'
]);
export function checkNewPassword(password){
  if(typeof password!=='string'||password.length<12)
    throw Error('Mật khẩu mới phải có ít nhất 12 ký tự; nên dùng cụm mật khẩu dài từ 16 ký tự.');
  if(password.length>256)throw Error('Mật khẩu không được vượt quá 256 ký tự.');
  const normalized=password.toLowerCase().replace(/[^a-z0-9]/g,'');
  if(weak.has(normalized)||/^(.{1,4})\1{2,}$/.test(password)||/^[0-9]{12,}$/.test(password))
    throw Error('Mật khẩu dễ đoán hoặc quá phổ biến. Hãy dùng một cụm mật khẩu riêng, dài hơn.');
  return true;
}
