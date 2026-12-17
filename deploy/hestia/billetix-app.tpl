server {
    listen      %ip%:%proxy_port%;
    server_name %domain_idn% %alias_idn%;
    error_log   /var/log/apache2/domains/%domain%.error.log error;

    include %home%/%user%/conf/web/%domain%/nginx.conf_*;

    location / {
        return 301 https://$host$request_uri;
    }
}
