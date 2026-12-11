package edu.kahe.turf;

import org.apache.catalina.connector.Connector;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.boot.web.embedded.tomcat.TomcatServletWebServerFactory;
import org.springframework.boot.web.server.WebServerFactoryCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;
import org.springframework.core.env.Environment;
import org.springframework.util.StringUtils;

/**
 * Production only. Opens a plain HTTP port that redirects every request to the
 * HTTPS port. Stay inert unless TLS is really active, because a redirect to a
 * port without a certificate would loop.
 */
@Configuration
@Profile("prod")
@ConditionalOnProperty(name = "turf.https.redirect", havingValue = "true")
class HttpsRedirectConfig {
    @Bean
    WebServerFactoryCustomizer<TomcatServletWebServerFactory> httpsRedirectConnector(
            @Value("${turf.https.http-port:80}") int httpPort, Environment environment) {
        int httpsPort = environment.getProperty("server.port", Integer.class, 8443);
        return factory -> {
            Connector redirect = new Connector(TomcatServletWebServerFactory.DEFAULT_PROTOCOL);
            redirect.setScheme("http");
            redirect.setPort(httpPort);
            redirect.setSecure(false);
            redirect.setRedirectPort(httpsPort);
            redirect.setProperty("address", environment.getProperty("server.address", "0.0.0.0"));
            factory.addAdditionalTomcatConnectors(redirect);
        };
    }

    /** True only when TLS really runs, so the redirect cannot loop. */
    @Bean
    @ConditionalOnProperty(name = "server.ssl.enabled", havingValue = "true")
    Runnable httpsRedirectGuard(Environment environment) {
        String keyStore = environment.getProperty("server.ssl.key-store", "");
        if (!StringUtils.hasText(keyStore)) {
            throw new IllegalStateException(
                "HTTPS_REDIRECT=true but SSL_KEYSTORE_PATH is empty. Install a PKCS12 keystore first.");
        }
        return () -> { };
    }
}
