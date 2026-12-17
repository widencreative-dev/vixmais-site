# Site Vix+ (Apache + PHP 8.3 com GD/WebP). O código fica num volume (/var/www/html),
# porque o painel grava ali: imoveis.json, fotos enviadas e admin/dados.
FROM php:8.3-apache
RUN apt-get update \
 && apt-get install -y --no-install-recommends libwebp-dev libjpeg-dev libpng-dev \
 && docker-php-ext-configure gd --with-webp --with-jpeg \
 && docker-php-ext-install -j"$(nproc)" gd exif \
 && a2enmod headers expires deflate rewrite \
 && rm -rf /var/lib/apt/lists/*
RUN printf 'upload_max_filesize=16M\npost_max_size=20M\nexpose_php=Off\nsession.cookie_httponly=1\n' > /usr/local/etc/php/conf.d/vix.ini \
 && printf '<Directory /var/www/html>\n  AllowOverride All\n  Require all granted\n</Directory>\nServerTokens Prod\nServerSignature Off\n' > /etc/apache2/conf-available/vix.conf \
 && a2enconf vix
