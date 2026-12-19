<#import "template.ftl" as layout>
<#import "passkeys.ftl" as passkeys>
<#import "social-providers.ftl" as identityProviders>
<@layout.registrationLayout displayMessage=!messagesPerField.existsError('username','password') displayInfo=realm.password && realm.registrationAllowed && !registrationDisabled??; section>
<!-- template: login.ftl (tema clubes) -->

    <#if section = "header">
        ${msg("loginAccountTitle")}
    <#elseif section = "form">
        <#assign fieldError = messagesPerField.getFirstError('username','password') />
        <#assign usernameLabel>
            <#if !realm.loginWithEmailAllowed>${msg("username")}<#elseif !realm.registrationEmailAsUsername>${msg("usernameOrEmail")}<#else>${msg("email")}</#if>
        </#assign>
        <div id="kc-form">
          <div id="kc-form-wrapper">
            <#if realm.password>
                <form id="kc-form-login" class="clubes-form" action="${url.loginAction}" method="post" novalidate="novalidate">
                    <#if !usernameHidden??>
                        <div class="clubes-form-group">
                            <label for="username" class="clubes-label"><span>${usernameLabel}</span></label>
                            <div class="clubes-field">
                                <span class="clubes-field-icon" aria-hidden="true">
                                    <svg viewBox="0 0 24 24" focusable="false" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                                        <rect x="2.5" y="5" width="19" height="14" rx="2.5"/>
                                        <path d="m3.5 7 8.5 6 8.5-6"/>
                                    </svg>
                                </span>
                                <span class="pf-v5-c-form-control<#if fieldError?has_content> pf-m-error</#if>">
                                    <input id="username" name="username" value="${login.username!''}" type="text"
                                           autocomplete="${(enableWebAuthnConditionalUI?has_content)?then('username webauthn', 'username')}"
                                           autofocus aria-invalid="<#if fieldError?has_content>true<#else>false</#if>"
                                           placeholder="nombre@club.com" />
                                </span>
                            </div>
                            <div id="input-error-container-username" class="clubes-field-error" aria-live="polite">
                                <#if fieldError?has_content>
                                    <span class="kc-feedback-text" id="input-error-username">${fieldError}</span>
                                </#if>
                            </div>
                        </div>
                    </#if>
                    <#assign passwordError = usernameHidden?? && fieldError?has_content />
                    <div class="clubes-form-group">
                        <label for="password" class="clubes-label"><span>${msg("password")}</span></label>
                        <div class="clubes-field clubes-field-password">
                            <span class="clubes-field-icon" aria-hidden="true">
                                <svg viewBox="0 0 24 24" focusable="false" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                                    <rect x="4" y="10.5" width="16" height="10.5" rx="2.5"/>
                                    <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/>
                                    <circle cx="12" cy="15.7" r="1.1"/>
                                </svg>
                            </span>
                            <span class="pf-v5-c-form-control<#if passwordError> pf-m-error</#if>">
                                <input id="password" name="password" type="password" autocomplete="current-password"
                                       <#if usernameHidden??>autofocus</#if>
                                       aria-invalid="<#if passwordError>true<#else>false</#if>"
                                       placeholder="••••••••" />
                            </span>
                            <button class="clubes-eye-toggle" type="button" aria-label="${msg('showPassword')}"
                                    aria-controls="password" data-password-toggle
                                    data-icon-show="clubes-eye clubes-eye-show" data-icon-hide="clubes-eye clubes-eye-hide"
                                    data-label-show="${msg('showPassword')}" data-label-hide="${msg('hidePassword')}"
                                    id="password-show-password">
                                <span class="clubes-eye clubes-eye-show" aria-hidden="true"></span>
                            </button>
                        </div>
                        <div id="input-error-container-password" class="clubes-field-error" aria-live="polite">
                            <#if passwordError>
                                <span class="kc-feedback-text" id="input-error-password">${fieldError}</span>
                            </#if>
                        </div>
                    </div>
                    <#if (realm.rememberMe && !usernameHidden??) || realm.resetPasswordAllowed>
                        <div class="clubes-form-aux">
                            <#if realm.rememberMe && !usernameHidden??>
                                <label class="clubes-checkbox" for="rememberMe">
                                    <input class="clubes-checkbox-input" type="checkbox" id="rememberMe" name="rememberMe" <#if login.rememberMe??>checked</#if> />
                                    <span>${msg("rememberMe")}</span>
                                </label>
                            </#if>
                            <#if realm.resetPasswordAllowed>
                                <a class="clubes-forgot-link" href="${url.loginResetCredentialsUrl}">${msg("doForgotPassword")}</a>
                            </#if>
                        </div>
                    </#if>
                    <input type="hidden" id="id-hidden-input" name="credentialId" <#if auth.selectedCredential?has_content>value="${auth.selectedCredential}"</#if>/>
                    <div class="clubes-form-actions">
                        <button class="clubes-submit" name="login" id="kc-login" type="submit">
                            <span>${msg("doLogIn")}</span>
                            <svg class="clubes-submit-arrow" viewBox="0 0 24 24" focusable="false" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                                <path d="M5 12h14"/>
                                <path d="m13 6 6 6-6 6"/>
                            </svg>
                        </button>
                    </div>
                </form>
            </#if>
            </div>
        </div>
        <@passkeys.conditionalUIData />
    <#elseif section = "socialProviders" >
        <#if realm.password && social.providers?? && social.providers?has_content>
            <@identityProviders.show social=social/>
        </#if>
    <#elseif section = "info" >
        <#if realm.password && realm.registrationAllowed && !registrationDisabled??>
            <div id="kc-registration-container">
                <div id="kc-registration">
                    <span>${msg("noAccount")} <a href="${url.registrationUrl}">${msg("doRegister")}</a></span>
                </div>
            </div>
        </#if>
    </#if>

</@layout.registrationLayout>
