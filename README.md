# AmenMoa 관리자 센터

Node 24에서 npm ci 후 npm run dev로 실행합니다. npm run build로 타입 검사와 프로덕션 빌드를 진행합니다.

개발 서버는 www.amenmoa.com의 실제 API로 요청을 보냅니다. 삭제는 영구 적용됩니다.
Supabase 이메일 로그인과 서버 ADMIN 권한이 필요합니다. 공개용 키만 브라우저에서 사용합니다.
배포용 Docker 이미지는 amenmoa-dev 네임스페이스에서 포트 8080으로 서비스하고 /api/v1/admin/ 요청을 amenmoa-backend로 전달합니다. 전용 HTTPS 호스트의 루트에 배포하세요.
